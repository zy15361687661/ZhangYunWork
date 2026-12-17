import { _decorator } from 'cc';
import BaseModel from 'db://assets/script/Base/BaseModel';
import ResMgr, { BundleType } from 'db://assets/script/Message/ResMgr';
const { ccclass } = _decorator;

export enum PawnZType {
  /** 刀兵 */
  dao = 0,
  /** 盾兵 */
  dunpai = 1,
  /** 骑兵 */
  qi = 2,
  /** 弓兵 */
  gong = 3,
  /** 刺客 */
  cike = 4,
}
export enum PawnCampType {
  /** 我 */
  my = 0,
  /** 敌人 */
  diren = 1,
}

@ccclass('GameModel')
export class PawnModel extends BaseModel {
  /**
   * 获取兵的形象
   * @param url 
   * @param cb 
   */
  public async loadBingIamge(url: string, cb: Function) {
    ResMgr.fenbaoLoad_Image('game/image/bing/' + url, (issuess: boolean, sp: any) => {
      if (issuess) {
        cb && cb(sp);
      }
    }, BundleType.fenbao1)
  }
}

export interface PawnData {
  type: number;
  hpval: string;
  attackval: string;
  attactRange: number;
  movespeed: number;
  camp: number;
  curhpval: string;
  x: number;
  y: number;
  level: number;
}

