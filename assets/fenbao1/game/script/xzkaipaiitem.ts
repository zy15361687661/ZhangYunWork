import { _decorator, Button, Component, Label, Node, Sprite, SpriteFrame } from 'cc';
import { PawnConfig } from './GameModel';
import { XZkaiPaiData } from './KaiPaiModel';
import ResMgr, { BundleType } from 'db://assets/script/Message/ResMgr';
import { PawnModel } from './PawnModel';
import MsgMgr from 'db://assets/script/Message/MsgMgr';
import { GameMsgEnum, GameMsgType } from './GameMsgEnum';

const { ccclass } = _decorator;

@ccclass('xzkaipaiitem')
export class xzkaipaiitem extends Component {
  /** 卡牌数据 */
  public xzData: XZkaiPaiData = null;
  private icon: Sprite = null;
  private labnum: Label = null;
  private mybtn: Button = null;
  protected onLoad(): void {
    this.icon = this.node.getChildByName('icon') ? this.node.getChildByName('icon').getComponent(Sprite) : null;
    this.labnum = this.node.getChildByName('labnum') ? this.node.getChildByName('labnum').getComponent(Label) : null;
    this.mybtn = this.node.getComponent(Button);
  }

  protected start(): void {
    this.mybtn.node.on(Node.EventType.TOUCH_END, this.onClick, this);
  }
  /** 初始化卡牌显示 */
  public initData(card: XZkaiPaiData) {
    this.xzData = card;
    const img = PawnConfig[card.type] ? PawnConfig[card.type].img : '';
    PawnModel.Self().loadBingIamge(img, (spr: SpriteFrame) => {
      this.icon.spriteFrame = spr;
    });;
  }
  /** 点击派发消息 */
  public onClick(): void {
    console.log("点击发送选择卡牌消息:"+GameMsgType.clickxzkaipaiitem);
    
    MsgMgr.emit(GameMsgType.clickxzkaipaiitem, this.xzData);
  }
}