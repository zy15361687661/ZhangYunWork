import { _decorator, find, Node } from 'cc';
import BaseView from 'db://assets/script/Base/BaseView';
import { Game_FenBao1_Type } from 'db://assets/script/Message/UIEnum';
import { GameView_Cengji } from 'db://assets/script/Message/UIMgr';
import { ObjectPool } from 'db://assets/script/Message/ObjectPool';
import MsgMgr from 'db://assets/script/Message/MsgMgr';
import { XZkaiPaiData } from './KaiPaiModel';
import { GameMsgEnum, GameMsgType } from './GameMsgEnum';
import { xzkaipaiitem } from './xzkaipaiitem';

const { ccclass } = _decorator;

@ccclass('UIXZkaipai')
export class UIXZkaipai extends BaseView {
  private f_kapai: Node = null;
  private cards: XZkaiPaiData[] = [];
  public init(): void {
    super.init();
    this._cengji = GameView_Cengji.Window;
    this.EventList.push({ msgenum: GameMsgType.openUIXZkaipai, eventCb: this.openUIXZkaipaiCallBack.bind(this) });
    this.EventList.push({ msgenum: GameMsgType.clickxzkaipaiitem, eventCb: this.onSelectCard.bind(this) });
  }
  protected onLoad(): void {
    super.onLoad();
    this.f_kapai = find('center/kapai', this.node);
  }

  private openUIXZkaipaiCallBack(data: XZkaiPaiData[]) {
    this.cards = data;
    for (const card of this.cards) {
      ObjectPool.Self().acquire(Game_FenBao1_Type.xzkaipaiitem, (node: Node) => {
        node.parent = this.f_kapai;
        node.active = true;
        const comp = node.getComponent(xzkaipaiitem);
        if (comp) comp.initData(card);
      });
    }
  }


  /** 卡牌点击消息回调 */
  private onSelectCard(data: XZkaiPaiData): void {
    console.log("收到点击选择开牌消息");
    this.uiClose();
  }

  uiClose() {
    const len = this.f_kapai.children.length
    for (let i = len - 1; i >= 0; i--) {
      ObjectPool.Self().release(Game_FenBao1_Type.xzkaipaiitem, this.f_kapai.children[i]);
    }
    super.uiClose();
  }
}