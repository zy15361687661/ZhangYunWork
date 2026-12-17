import { _decorator, Component, Label, Node, Sprite, SpriteFrame } from 'cc';
import { MyPawn, PawnConfig } from './GameModel';
import ResMgr, { BundleType } from 'db://assets/script/Message/ResMgr';
import { PawnModel } from './PawnModel';

const { ccclass, property } = _decorator;

@ccclass('xbitem')
export class xbitem extends Component {
  /** 对应逻辑小兵 */
  public pawn: MyPawn = null;
  private lab: Label = null;
  private lg: Sprite = null;
  protected onLoad(): void {
    this.lab = this.node.getChildByName('Label') ? this.node.getChildByName('Label').getComponent(Label) : null;
    this.lg = this.node.getChildByName('lg') ? this.node.getChildByName('lg').getComponent(Sprite) : null;
  }
  public initData(pawn: MyPawn) {
    this.pawn = pawn;
    this.refresh();
  }
  /** 刷新显示：血条文案/兵种图标 */
  public refresh() {
    if (!this.pawn) return;
    if (this.lg) {
      const img = PawnConfig[this.pawn.type] ? PawnConfig[this.pawn.type].img : '';
      PawnModel.Self().loadBingIamge(img, (spr: SpriteFrame) => {
        this.lg.spriteFrame = spr;
      });;
  }
  // if(this.lab) {
  //   let s = PawnConfig[this.pawn.type] ? PawnConfig[this.pawn.type].name : '';
  //   if (this.pawn.level > 0) s += 'Lv' + this.pawn.level;
  //   s += ' ' + Math.max(0, Math.ceil(this.pawn.hp));
  //   this.lab.string = s;
  // }
}
  /** 设置逻辑血量并刷新 */
  public setHp(v: number) {
  if (this.pawn) { this.pawn.hp = v; this.refresh(); }
}
  public updatePos() {
  if (this.pawn && this.node) this.node.setPosition(this.pawn.pos.x, this.pawn.pos.y);
}
}
type SpriteFrameLike = import('cc').SpriteFrame;
