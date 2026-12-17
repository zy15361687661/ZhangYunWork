import { _decorator, Graphics, UITransform, Node, Vec3, v3, Color, EventTarget } from 'cc';
import BaseModel from 'db://assets/script/Base/BaseModel';
import { AStarPathFinder } from 'db://assets/script/Map/AStarPathFinder';

import { PawnCampType, PawnZType } from './PawnModel';
import { FrameScheduler } from 'db://assets/script/Map/FrameScheduler';

const { ccclass } = _decorator;

export const GameGridSize = 50;
export const SpawnRowCount = 4;
/** 单方满员上限（由格子数动态计算，初期 4 排） */
export let MaxSquad = 42;
/** 当前实际生成行数（动态扩排后会增长） */
export let SpawnRowTotal = SpawnRowCount;
/** 每排格子数（列数，由地图宽度决定） */
export let PerRowCols = 0;
/** 单行可容纳兵数量（= 每排列数，供均分用） */
export let RowCapacity = 0;

export const PawnConfig: Record<number, { name: string; hp: number; atk: number; atkRange: number; moveSpeed: number; img: string; }> = {
  [PawnZType.dao]: { name: '刀兵', hp: 110, atk: 15, atkRange: 25, moveSpeed: 5, img: 'bing_0' },
  [PawnZType.dunpai]: { name: '盾兵', hp: 300, atk: 23, atkRange: 25, moveSpeed: 2, img: 'bing_1' },
  [PawnZType.qi]: { name: '骑兵', hp: 220, atk: 28, atkRange: 25, moveSpeed: 10, img: 'bing_2' },
  [PawnZType.gong]: { name: '弓兵', hp: 70, atk: 31, atkRange: 100, moveSpeed: 5, img: 'bing_3' },
  [PawnZType.cike]: { name: '刺客', hp: 150, atk: 30, atkRange: 25, moveSpeed: 7, img: 'bing_4' },
};
/** 前排优先/生成优先级：盾兵 > 刀兵 > 骑兵 > 刺客 > 弓兵 */
export const AheadPriority: number[] = [PawnZType.dunpai, PawnZType.dao, PawnZType.qi, PawnZType.cike, PawnZType.gong];

/** 行内单个兵种放置结果 */
export interface RowPlan {
  type: number;
  cells: { x: number; y: number; }[];
}
/** 一次部署的最终行计划：row 为最终行索引（0=最末排底边/顶边远端，rowCount-1=最前排） */
export interface DeployRows {
  rowCount: number;
  rows: RowPlan[];
}
/** 部署返回：生成的小兵列表 + 行计划（供视图动画） */
export interface DeployResult {
  pawns: MyPawn[];
  rows: DeployRows;
}

/** 第 1-7 局每局可选卡牌次数：3/2/3/4/3/4/2 */
export const ROUND_PICK_COUNT: number[] = [3, 2, 3, 4, 3, 4, 2];


/** 单方阵营的累计兵力与状态 */
export interface SquadData {
  /** 兵种累计数量：type -> 数量（跨局继承） */
  unitCount: Record<number, number>;
  /** 兵种等级：type -> 等级（跨局继承，只升不降） */
  unitLevel: Record<number, number>;
  /** 本局战斗中的单位 */
  units: MyPawn[];
  /** 最近一局选择记录（调试/展示） */
  lastPick: { type: number; num: number; }[];
  /** 兵种内部序号（跨部署保留，用于视图节点复用匹配） */
  typeSeq: Record<number, number>;
}

/** 战斗单位 */
export interface MyPawn {
  camp: number;
  type: number;
  level: number;
  hpMax: number;
  hp: number;
  atk: number;
  atkRange: number;
  moveSpeed: number;
  /** 世界坐标（map 局部坐标） */
  pos: Vec3;
  alive: boolean;
  /** 视图节点（由 UIGame/xbitem 绑定） */
  view: Node | null;
  /** 当前朝向目标 */
  target: MyPawn | null;
  /** 当前路径 / 已走索引 */
  curPath: Vec3[];
  pathIdx: number;
  /** 移动累加器（秒） */
  moveAcc: number;
  /** 攻击冷却（秒） */
  atkCd: number;
  /**被占领 */
  engaged: boolean;
  /** 视图复用匹配键（配合 SquadData.typeSeq） */
  viewKey: string;
}

@ccclass('GameModel')
export class GameModel extends BaseModel {
  constructor() { super(); }

  /** 创建空的阵营数据（外部调用：GameModel.Self().createSquadData()） */
  public createSquadData(): SquadData {
    return { unitCount: {}, unitLevel: {}, units: [], lastPick: [], typeSeq: {} };
  }

  /** 创建战斗单位（外部调用：GameModel.Self().createPawn(...)） */
  public createPawn(camp: number, type: number, level: number, pos: Vec3): MyPawn {
    const cfg = PawnConfig[type];
    const hpMax = cfg.hp + level * 10;
    return {
      camp, type, level,
      hpMax, hp: hpMax,
      atk: cfg.atk + level * 5,
      atkRange: cfg.atkRange,
      moveSpeed: cfg.moveSpeed,
      pos: pos.clone(),
      alive: true,
      view: null,
      target: null,
      curPath: [],
      pathIdx: 0,
      moveAcc: 0,
      atkCd: 0,
      engaged: false,
      viewKey: "",
    };
  }

  /** 重置单位寻路状态 */
  private pygameResetPath(p: MyPawn): void { p.curPath = []; p.pathIdx = 0; }

  /** 总格子（中心坐标）：totalgrid[row][col] */
  public totalgrid: { x: number; y: number; iscreator: boolean; }[][] = [];
  /** 我方生成区（后 3 排），每排为格子中心坐标 */
  public myscgrid: { x: number; y: number; iscreator: boolean; }[][] = [];
  /** 敌方生成区（前 3 排） */
  public dfscgird: { x: number; y: number; iscreator: boolean; }[][] = [];
  public mapWidth = 0;
  public mapHeight = 0;
  public curRound = 1;
  public myWin = 0;
  public enWin = 0;
  public playing = false;
  public canChoose = false;
  /** 本局是否已完成第一张卡选择（用于部署时点） */
  public firstPickDone = false;
  public squadMy: SquadData = this.createSquadData();
  public squadEn: SquadData = this.createSquadData();
  public event = new EventTarget();

  /** 划分 map 为 50x50 格子，并初始化 A* 网格（全可走） */
  public drawGridOnNode(huabi: Graphics, isceshi = false, size = GameGridSize) {
    const uiTransform = huabi ? huabi.node.parent.getComponent(UITransform) : null;
    if (!uiTransform) {
      console.error('测试格子绘画，画笔或画笔父节点不存在');
      return;
    }
    this.mapWidth = uiTransform.width;
    this.mapHeight = uiTransform.height;
    this.totalgrid.length = 0; this.myscgrid.length = 0; this.dfscgird.length = 0;
    const width = uiTransform.width;
    const height = uiTransform.height;
    if (isceshi && huabi) {
      huabi.clear();
      huabi.lineWidth = 2;
      huabi.strokeColor = Color.GRAY;
    }
    const startX = -width / 2;
    const startY = height / 2;
    for (let y = 0; y < height; y += size) {
      const row: { x: number; y: number; iscreator: boolean; }[] = [];
      for (let x = 0; x < width; x += size) {
        const currentX = startX + x;
        const currentY = startY - y - size;
        row.push({ x: currentX + size / 2, y: currentY + size / 2, iscreator: false });
        if (isceshi && huabi) { huabi.rect(currentX, currentY, size, size); huabi.stroke(); }
      }
      this.totalgrid.push(row);
    }
    for (let i = 0; i < SpawnRowCount; i++) this.dfscgird.push(this.totalgrid[i]);
    for (let i = this.totalgrid.length - SpawnRowCount; i < this.totalgrid.length; i++) this.myscgrid.push(this.totalgrid[i]);
    const cols = this.totalgrid[0] ? this.totalgrid[0].length : 13;
    MaxSquad = cols * SpawnRowCount;
    SpawnRowTotal = SpawnRowCount;
    PerRowCols = cols;
    RowCapacity = cols;
    console.log("绘画格子结束");
    this.buildNavGrid();
  }

  /** 构建 A* 网格：直接喂入全可走的格子生成 */
  public buildNavGrid() {
    const data = [];
    let id = 0;
    const gs = GameGridSize;
    for (let y = 0; y < this.totalgrid.length; y++) {
      for (let x = 0; x < this.totalgrid[y].length; x++) {
        const c = this.totalgrid[y][x];
        data.push({
          id: id++, isrun: true, rect: {
            x: c.x - gs / 2, y: c.y - gs / 2, width: gs, height: gs, contains(pt: any) {
              return pt.x >= this.x && pt.x <= this.x + this.width && pt.y >= this.y && pt.y <= this.y + this.height;
            }
          }
        });
      }
    }
    

    // 用带 FrameScheduler 的重建方式（全可走，不做占位烘焙）
    // 1. 创建宿主节点（用于分帧加载）
    const hostNode = new Node('FrameSchedulerHost');
    // 2. 添加组件
    const scheduler = hostNode.addComponent(FrameScheduler);
    AStarPathFinder.self.generateGrid(data, gs, scheduler, null, 1);
  }

  /** 清理兵种累计表（跨局不清除 unitCount/unitLevel） */
  public clearRoundUnits() {
    this.squadMy.units.length = 0;
    this.squadEn.units.length = 0;
  }

  /** 开始新一局：清空本局单位，回到未开战状态 */
  public initRound() {
    this.clearRoundUnits();
    this.playing = false;
    this.canChoose = false;
    this.firstPickDone = false;
    this.event.emit('round-init');
  }

  /** 一局结束：累计胜局，返回是否已分出总胜负 */
  public onRoundEnd(winCamp: number): boolean {
    if (winCamp === PawnCampType.my) this.myWin++;
    else this.enWin++;
    this.playing = false;
    this.event.emit('round-end', winCamp);
    return this.myWin >= 4 || this.enWin >= 4;
  }

  /** 获取某方某兵种当前等级 */
  public getLevel(camp: number, type: number): number {
    const sd = camp === PawnCampType.my ? this.squadMy : this.squadEn;
    return sd.unitLevel[type] || 0;
  }

  /** 随机生成一张卡（兵种+数量 1-3；兵种数满 4 后只随机已选择兵种，无数量上限） */
  public genCard(camp: number): { type: number; num: number; level: number } {
    const sd = camp === PawnCampType.my ? this.squadMy : this.squadEn;
    const usedTypes = Object.keys(sd.unitCount).filter(k => sd.unitCount[+k] > 0).map(Number);
    let cand: number[];
    if (usedTypes.length >= 4) cand = usedTypes.slice();
    else cand = AheadPriority.slice();
    const type = cand[Math.floor(Math.random() * cand.length)];
    let num = 1 + Math.floor(Math.random() * 3);
    return { type, num, level: this.getLevel(camp, type) };
  }

  /** 生成一局的一批卡 */
  public genCards(camp: number, count: number): { type: number; num: number; level: number }[] {
    const arr = [];
    for (let i = 0; i < count; i++) arr.push(this.genCard(camp));
    return arr;
  }

  /** 应用一张卡：无上限累加兵种数量（不再转为升级卡） */
  public applyPick(camp: number, card: { type: number; num: number; level: number }) {
    const sd = camp === PawnCampType.my ? this.squadMy : this.squadEn;
    sd.unitCount[card.type] = (sd.unitCount[card.type] || 0) + card.num;
    sd.lastPick.push({ type: card.type, num: card.num });
  }

  /** 行内从中心列向左右扩散的列序列 */
  private centerSpread(length: number): number[] {
    const arr: number[] = [];
    const c = Math.floor((length - 1) / 2);
    arr.push(c);
    for (let d = 1; d < length; d++) {
      if (c - d >= 0) arr.push(c - d);
      if (c + d < length) arr.push(c + d);
    }
    return arr;
  }

  /** 将 num 个兵均分到 rows 行，返回每行的数量 */
  private splitRows(num: number, rows: number): number[] {
    const out: number[] = new Array(rows).fill(0);
    if (rows <= 0) return out;
    const base = Math.floor(num / rows);
    const extra = num % rows;
    for (let i = 0; i < rows; i++) out[i] = base + (i < extra ? 1 : 0);
    return out;
  }

  /**
   * 部署一方累计兵力（无上限动态扩排）。
   * 规则：每个兵种独占一行（同排不混兵种）；rear(弓骑刺) 靠远端，front(刀盾) 靠近端；
   * 混合时 rear 从最远端起、front 紧邻其后；仅单一类别时从首发行（我方倒数第2排/敌方第2排）起。
   * 行内从中心向左右扩散；单个兵种数量超过一行容量时均分到多行；
   * 行数不足时向远端方向动态扩排（我方朝底边、敌方朝顶边）。
   */
  public deploy(sd: SquadData, camp: number): MyPawn[] {
    const placed: MyPawn[] = [];
    const grid = this.totalgrid;
    if (!grid.length || !grid[0]) { sd.units = []; return placed; }
    const capacity = grid[0].length;
    const types = Object.keys(sd.unitCount).filter(k => (sd.unitCount[+k] || 0) > 0).map(Number);
    if (!types.length) { sd.units = []; return placed; }

    const isFront = (t: number) => t === PawnZType.dunpai || t === PawnZType.dao;
    const rowsNeed = (t: number) => Math.max(1, Math.ceil((sd.unitCount[t] || 0) / capacity));
    const rearTypes = types.filter(t => !isFront(t));
    const frontTypes = types.filter(t => isFront(t));

    // 行号：r=1 对应首发行（我方倒数第2排/敌方第2排），r 增大朝远端（我方底边/敌方顶边）
    const useRearStart = (frontTypes.length > 0 && rearTypes.length > 0) ? 1 : 2;
    const rearEnd = rearTypes.length ? useRearStart + rearTypes.reduce((a, t) => a + rowsNeed(t), 0) - 1 : useRearStart - 1;
    const frontStart = frontTypes.length ? (rearTypes.length ? rearEnd + 1 : useRearStart) : 0;
    const frontEnd = frontTypes.length ? frontStart + frontTypes.reduce((a, t) => a + rowsNeed(t), 0) - 1 : 0;

    // 远端行 r -> 实际 totalgrid 行坐标
    const gridRowOf = (r: number) => camp === PawnCampType.my ? grid.length - r : r - 1;

    // 为兵种分配 cell（中心扩散）；行序由行号保证独占
    const seq: Record<number, number> = {};
    const fillType = (type: number, num: number, rowStart: number) => {
      const need = rowsNeed(type);
      const per = this.splitRows(num, need);
      const lv = this.getLevel(camp, type);
      for (let i = 0; i < need; i++) {
        const cnt = per[i];
        if (cnt <= 0) continue;
        const gRow = gridRowOf(rowStart + i);
        if (gRow < 0 || gRow >= grid.length) continue;
        const row = grid[gRow];
        const cols = this.centerSpread(row.length);
        for (let k = 0; k < cnt; k++) {
          const cell = row[cols[k % cols.length]];
          const mi = seq[type] ? (seq[type] += 1) : (seq[type] = 1);
          const pawn = this.createPawn(camp, type, lv, v3(cell.x, cell.y, 0));
          pawn.viewKey = camp + ':' + type + ':' + mi;
          placed.push(pawn);
        }
      }
    };

    if (rearTypes.length) {
      let r = useRearStart;
      for (const t of rearTypes) { fillType(t, sd.unitCount[t] || 0, r); r += rowsNeed(t); }
    }
    if (frontTypes.length) {
      let f = frontStart;
      for (const t of frontTypes) { fillType(t, sd.unitCount[t] || 0, f); f += rowsNeed(t); }
    }
    sd.units = placed;
    return placed;
  }

  /** 最近敌方小兵 */
  public findNearestEnemy(pawn: MyPawn, enemies: MyPawn[]): MyPawn | null {
    let best: MyPawn = null; let bd = Infinity;
    for (const e of enemies) {
      if (!e.alive) continue;
      const d = Vec3.distance(pawn.pos, e.pos);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  /** A* 寻路（返回路径点，起点已被剔除） */
  public findPath(start: Vec3, end: Vec3): Vec3[] {
    return AStarPathFinder.self.findPath(start, end, 'my');
  }

  /** 当前格的中心位置（就近格点） */
  public nearestGridCenter(p: Vec3): Vec2Like {
    const gs = GameGridSize;
    const x = Math.round(p.x / gs) * gs;
    const y = Math.round(p.y / gs) * gs;
    return { x, y };
  }

  /** 移动一步（走格子中心，并避开占位单位） */
  public stepMove(pawn: MyPawn, dt: number): void {
    if (!pawn.target || !pawn.target.alive) {
      this.pygameResetPath(pawn);
      pawn.target = this.findNearestEnemy(pawn, pawn.camp === PawnCampType.my ? this.squadEn.units : this.squadMy.units);
    }
    const target = pawn.target;
    if (!target) return;
    const dist = Vec3.distance(pawn.pos, target.pos);
    if (dist <= pawn.atkRange + 15) {
      pawn.engaged = true;
      return;
    }
    // 寻路（重新计算或按需）
    if (!pawn.curPath || pawn.curPath.length === 0 || !pawn.target) {
      const path = this.findPath(pawn.pos, target.pos);
      if (!path || path.length === 0) {
        // 直接逼近
        const dir = target.pos.subtract(pawn.pos).normalize();
        const step = pawn.moveSpeed * dt;
        pawn.pos = pawn.pos.add(dir.multiplyScalar(step));
        return;
      }
      pawn.curPath = path;
      pawn.pathIdx = 0;
    }
    const way = pawn.curPath[pawn.pathIdx];
    if (!way) return;
    this.moveToward(pawn, way, dt);
    if (Vec3.distance(pawn.pos, way) < 2) {
      pawn.pathIdx++;
    }
  }

  /** 朝向某点移动一步 */
  public moveToward(pawn: MyPawn, dest: Vec3, dt: number): void {
    // 占位阻挡：检测目标格附近是否有其他可走却占用的单位，是则轻微绕开
    const step = pawn.moveSpeed * dt;
    const d = Vec3.distance(pawn.pos, dest);
    if (d <= step) { pawn.pos = dest.clone(); return; }
    const dir = dest.subtract(pawn.pos).normalize();
    const next = pawn.pos.add(dir.multiplyScalar(step));
    const blocker = this.findBlocker(pawn, next);
    if (blocker) {
      // 垂直绕行
      const perp = v3(-dir.y, dir.x, 0);
      pawn.pos = pawn.pos.add(perp.multiplyScalar(step));
    } else {
      pawn.pos = next;
    }
  }

  /** 找阻挡单位（同阵营/敌方占位，排除自己与目标本身） */
  public findBlocker(pawn: MyPawn, next: Vec3): MyPawn | null {
    const others = pawn.camp === PawnCampType.my ? this.squadMy.units : this.squadEn.units;
    for (const o of others) {
      if (o === pawn || !o.alive) continue;
      if (o === pawn.target) continue;
      if (Vec3.distance(next, o.pos) < 22) return o;
    }
    return null;
  }

  /** 攻击一步 */
  public stepAttack(pawn: MyPawn, dt: number): void {
    if (!pawn.target || !pawn.target.alive) return;
    if (Vec3.distance(pawn.pos, pawn.target.pos) > pawn.atkRange + 10) return;
    pawn.atkCd -= dt;
    if (pawn.atkCd > 0) return;
    pawn.atkCd = 1 / Math.max(0.5, pawn.moveSpeed);
    // 扣血并判定死亡（原 MyPawn.takeDamage 逻辑，类改 interface 后内联到此处）
    const victim = pawn.target;
    victim.hp -= pawn.atk;
    if (victim.hp <= 0) { victim.hp = 0; victim.alive = false; }
    const killed = !victim.alive;
    pawn.engaged = true;
    if (killed && victim.view) victim.view.emit('dead');
  }

  /** 每帧推进战斗 */
  public battleUpdate(dt: number): void {
    if (!this.playing) return;
    const allies = this.squadMy.units;
    const enemies = this.squadEn.units;
    for (const p of allies) { if (p.alive) { this.stepPawn(p, enemies, dt); } }
    for (const p of enemies) { if (p.alive) { this.stepPawn(p, allies, dt); } }
    this.checkRoundEnd();
  }

  /** 单个单位决策：移动或攻击 */
  public stepPawn(pawn: MyPawn, foes: MyPawn[], dt: number): void {
    if (!pawn.alive) return;
    const target = this.findNearestEnemy(pawn, foes);
    if (!target) return;
    pawn.target = target;
    const dist = Vec3.distance(pawn.pos, target.pos);
    if (dist <= pawn.atkRange + 8) {
      this.stepAttack(pawn, dt);
    } else {
      this.stepMove(pawn, dt);
    }
  }

  /** 判定是否一方全灭，结束本局 */
  public checkRoundEnd(): void {
    if (!this.playing) return;
    const a = this.squadMy.units.filter(u => u.alive).length;
    const e = this.squadEn.units.filter(u => u.alive).length;
    if (a === 0 && e === 0) { this.onRoundEnd(PawnCampType.my); return; }
    if (e === 0) { this.onRoundEnd(PawnCampType.my); return; }
    if (a === 0) { this.onRoundEnd(PawnCampType.diren); return; }
  }
}
export interface Vec2Like { x: number; y: number; }