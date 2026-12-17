import { _decorator } from 'cc';
import BaseModel from 'db://assets/script/Base/BaseModel';
import { PawnCampType } from './PawnModel';
import { GameModel, PawnConfig } from './GameModel';

const { ccclass } = _decorator;

export interface XZkaiPaiData {
  type: number;
  num: number;
  level: number;
  isUpgrade: boolean;
}

export interface CardData {
  type: number;
  num: number;
  level: number;
  /** 该卡是否升级卡（兵种已满三排时随机出升级） */
  isUpgrade: boolean;
}

/** 卡牌核心逻辑 */
@ccclass('KaiPaiModel')
export class KaiPaiModel extends BaseModel {
  constructor() { super(); }

  /** 生成一局的一张卡（含升级判定） */
  public genOne(camp: number): CardData {
    const gm = GameModel.Self();
    const sd = camp === PawnCampType.my ? gm.squadMy : gm.squadEn;
    const card = gm.genCard(camp);
    const curNum = sd.unitCount[card.type] || 0;
    const isUpgrade = curNum + card.num > maxSquadSafe();
    return { type: card.type, num: card.num, level: isUpgrade ? (sd.unitLevel[card.type] || 0) + 1 : (sd.unitLevel[card.type] || 0), isUpgrade };
  }

  /** 生成一局的一批卡 */
  public genBatch(camp: number, count: number): CardData[] {
    const arr: CardData[] = [];
    for (let i = 0; i < count; i++) arr.push(this.genOne(camp));
    return arr;
  }

  /** 玩家选中一张卡：应用到累计兵力 */
  public pick(camp: number, card: CardData) {
    GameModel.Self().applyPick(camp, { type: card.type, num: card.num, level: card.level });
  }

  /** 获取兵种显示名 */
  public typeName(type: number): string {
    return PawnConfig[type] ? PawnConfig[type].name : '';
  }
  /** 获取兵种图标 */
  public typeImg(type: number): string {
    return PawnConfig[type] ? PawnConfig[type].img : '';
  }
}
function maxSquadSafe(): number { return 39; }
