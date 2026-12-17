import { _decorator, Graphics, Node, Prefab, instantiate, Vec3, tween, Label, find } from 'cc';
import BaseView from 'db://assets/script/Base/BaseView';
import { Game_FenBao1_Type } from 'db://assets/script/Message/UIEnum';
import { GameView_Cengji } from 'db://assets/script/Message/UIMgr';
import UIMgr from 'db://assets/script/Message/UIMgr';
import ResMgr, { BundleType } from 'db://assets/script/Message/ResMgr';
import { GameModel, MyPawn, PawnConfig, ROUND_PICK_COUNT } from './GameModel';
import { KaiPaiModel, CardData } from './KaiPaiModel';
import { PawnCampType } from './PawnModel';
import { xbitem } from './xbitem';
import { GameMsgType } from './GameMsgEnum';

const { ccclass } = _decorator;

@ccclass('UIGame')
export class UIGame extends BaseView {
  private huabi: Graphics = null;
  private f_xbNode: Node = null;
  private model: GameModel = null;
  private kaiPai: KaiPaiModel = null;

  /** 本局我方/敌方已选卡次数 */
  /**当前第几次选卡 */
  private curxznum:number = 0;
  private myPickLeft = 0;
  private enPickLeft = 0;
  private waitingPlayer = false;
  private fighting = false;
  private myViewInited = false;
  private enViewInited = false;
  private pendingDeployAfterPick = false;

  public init(): void {
    super.init();
    this._cengji = GameView_Cengji.UI;
    this.EventList.push({ msgenum: GameMsgType.clickxzkaipaiitem, eventCb: this.clickxzkaipaiitemCallBack.bind(this) });
    this.model = GameModel.Self();
    this.kaiPai = new KaiPaiModel();
  }

  protected onLoad(): void {
    super.onLoad();
    this.huabi = find('center/map/Graphics', this.node) ? find('center/map/Graphics', this.node).getComponent(Graphics) : null;
    this.f_xbNode = find('center/map/XB', this.node);
  }

  start(): void {
    this.model.drawGridOnNode(this.huabi, true);
    this.bindRoundEvents();
    this.startMatch();
  }

  update(dt: number): void {
    if (this.fighting) this.model.battleUpdate(dt);
  }

  /** 开始一场完整比赛（多局） */
  public startMatch(): void {
    this.model.curRound = 1;
    this.model.myWin = 0;
    this.model.enWin = 0;
    this.model.squadMy.unitCount = {};
    this.model.squadMy.unitLevel = {};
    this.model.squadEn.unitCount = {};
    this.model.squadEn.unitLevel = {};
    this.clearField();
    this.model.initRound();
    this.startRound();
  }

  /** 开始一局 */
  public startRound(): void {
    if (this.model.curRound > 7) return;
    console.log('[对局] 第 ' + this.model.curRound + ' 局开始');
    this.clearField();
    this.model.initRound();
    // 每局开始前重新部署上一局累计兵种和数量
    this.deployAll();
    this.myViewInited = true;
    this.enViewInited = true;
    const count = ROUND_PICK_COUNT[this.model.curRound - 1];
    this.myPickLeft = count;
    this.enPickLeft = count;
    this.model.canChoose = true;
    this.pendingDeployAfterPick = false;
    this.showPlayerCards();
    // 敌方自动选择（随机 3-6 秒）
    this.scheduleOnce(() => { this.enemyAutoPick(); }, 3 + Math.random() * 3);
  }

  /** 清空战场小兵节点 */
  public clearField(): void {
    if (this.f_xbNode) {
      for (let i = this.f_xbNode.children.length - 1; i >= 0; i--) {
        this.f_xbNode.children[i].destroy();
      }
    }
    if (this.model) {
      this.model.squadMy.units = [];
      this.model.squadEn.units = [];
    }
  }

  /** 部署双方累计兵力到格子（并生成视图） */
  public deployAll(): void {
    this.deployCamp(PawnCampType.my, this.model.squadMy);
    this.deployCamp(PawnCampType.diren, this.model.squadEn);
  }

  /** 部署一方并创建视图 */
  public deployCamp(camp: number, sd): MyPawn[] {
    const pawns = this.model.deploy(sd, camp);
    const parentNode = this.f_xbNode;
    for (const p of pawns) {
      this.spawnPawnView(p, parentNode);
    }
    return pawns;
  }

  /** 加载 xbitem 预制体并创建小兵视图 */
  public spawnPawnView(pawn: MyPawn, parent: Node): void {
    const fn = (issuess: boolean, pre: Prefab) => {
      if (!issuess || !pre || !this.node || !this.node.isValid) return;
      const node = instantiate(pre);
      node.parent = parent;
      node.setPosition(pawn.pos.x, pawn.pos.y, 0);
      const comp = node.getComponent(xbitem);
      if (comp) {
        comp.initData(pawn);
        pawn.view = node;
        node.on('dead', () => {
          if (node && node.isValid) tween(node).to(0.25, { scale: Vec3.ZERO }).call(() => { node.destroy(); }).start();
        }, this);
      }
    };
    // 首次加载 prefab 后后续复用
    ResMgr.fenbaoLoad_Prefab(Game_FenBao1_Type.xbitem, fn, BundleType.fenbao1);
  }

  /** 展示玩家卡牌选择（每张卡一个 xzkaipaiitem） */
  public showPlayerCards(): void {
    if (this.myPickLeft <= 0) return;
    const cards: CardData[] = this.kaiPai.genBatch(PawnCampType.my, this.myPickLeft);
    UIMgr.dispatch(Game_FenBao1_Type.UIXZkaipai, GameMsgType.openUIXZkaipai, cards)
    // UIMgr.show(Game_FenBao1_Type.UIXZkaipai, () => {
    //   const win = UIMgr.getInstance(Game_FenBao1_Type.UIXZkaipai);
    //   if (win && (win as any).openCards) (win as any).openCards(cards, PawnCampType.my, (card: CardData) => {
    //     this.onPlayerPick(card);
    //   });
    // });
  }

  /** 玩家选择一张卡后 */
  public onPlayerPick(card: CardData): void {
    this.kaiPai.pick(PawnCampType.my, card);
    this.myPickLeft--;
    if (this.myPickLeft > 0) {
      // 继续同一局剩余次数
      this.scheduleOnce(() => this.showPlayerCards(), 0.15);
    } else {
      // 选完：重新部署并开始对战
      this.model.canChoose = false;
      // UIMgr.close(Game_FenBao1_Type.UIXZkaipai);
      this.afterPickDone();
    }
  }

  /** 我方选完卡后的收尾（等敌方选完） */
  public afterPickDone(): void {
    // 重新部署我方最新兵力
    this.deployCamp(PawnCampType.my, this.model.squadMy);
    if (this.enPickLeft <= 0) {
      this.startFighting();
    }
  }

  /** 敌方自动随机选卡：随机 3-6 秒 → 随机选一张；选完自身次数后部署 */
  public enemyAutoPick(): void {
    if (this.enPickLeft <= 0) return;
    const card: CardData = this.kaiPai.genOne(PawnCampType.diren);
    this.kaiPai.pick(PawnCampType.diren, card);
    this.enPickLeft--;
    console.log('[敌方] 选择:', card);
    if (this.enPickLeft > 0) {
      this.scheduleOnce(() => this.enemyAutoPick(), 3 + Math.random() * 3);
    } else {
      this.deployCamp(PawnCampType.diren, this.model.squadEn);
      if (this.myPickLeft <= 0 && this.enPickLeft <= 0) {
        this.model.canChoose = false;
        this.startFighting();
      }
    }
  }

  /** 双方选卡完成后开始对战 */
  public startFighting(): void {
    if (this.model.playing || this.fighting) return;
    this.model.playing = true;
    this.fighting = true;
    // 简单游戏开始过渡
    this.scheduleOnce(() => {
      console.log('[对局] 战斗开始');
    }, 0.5);
  }

  /** 监听一局结束（在 start 里注册） */
  public bindRoundEvents(): void {
    this.model.event.on('round-end', this.handleRoundEnd, this);
  }

  /** 一局结束回调 */
  public handleRoundEnd(winCamp: number): void {
    this.fighting = false;
    this.model.playing = false;
    console.log('[对局] 第' + this.model.curRound + '局结束，胜方:', winCamp === PawnCampType.my ? '我方' : '敌方', '比分 ' + this.model.myWin + ':' + this.model.enWin);
    if (this.model.myWin >= 4 || this.model.enWin >= 4 || this.model.curRound >= 7) {
      // 整个比赛结束
      this.finishMatch();
    } else {
      // 继续进行下一局：重新部署累计兵力，然后新一轮选卡
      this.model.curRound++;
      this.scheduleOnce(() => this.startRound(), 0.8);
    }
  }

  /** 整场比赛结束：打开结算界面 */
  public finishMatch(): void {
    const win = this.model.myWin >= 4;
    UIMgr.show(Game_FenBao1_Type.UIGameOver, () => {
      const ov = UIMgr.getInstance(Game_FenBao1_Type.UIGameOver) as any;
      if (ov) {
        const title = find('center/labtitle', ov.node) as any;
        const name = find('center/labname', ov.node) as any;
        if (title && title.getComponent) title.getComponent('cc.Label').string = win ? '胜利' : '失败';
        if (name && name.getComponent) name.getComponent('cc.Label').string = '比分 ' + this.model.myWin + ' : ' + this.model.enWin;
        // 返回按钮
        const btnclose = find('center/btnclose', ov.node) as any;
        if (btnclose && btnclose.getComponent) {
          btnclose.on('click', () => { this.onExit(); }, this);
        }
      }
    });
  }

  /** 返回大厅/关闭对局 */
  public onExit(): void {
    UIMgr.close(Game_FenBao1_Type.UIGameOver);
    this.uiClose();
  }

  uiclose() {
    this.fighting = false;
    super.uiClose();
  }

  /**
   * 点击选择卡牌item回调
   * @param data 
   */
  private clickxzkaipaiitemCallBack(data: CardData) {
    console.log("UIGame收到选择卡牌消息", data);
    this.onPlayerPick(data);
  }
}
