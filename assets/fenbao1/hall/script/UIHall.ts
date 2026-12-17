import { _decorator, Button, Component, find, Label, Node, NodeEventType, ProgressBar } from 'cc';
import { LoginData } from 'db://assets/login/script/LoginData';
import BaseView from 'db://assets/script/Base/BaseView';
import { SoundManager } from 'db://assets/script/Message/SoundManager';
import { Game_FenBao1_Type, Sound } from 'db://assets/script/Message/UIEnum';
import UIMgr, { GameView_Cengji } from 'db://assets/script/Message/UIMgr';
import UtilTool from 'db://assets/script/tool/UtilTools';

const { ccclass, property } = _decorator;

@ccclass('UIHall')
export class UIHall extends BaseView {
    /**按钮开始 */
    private btnplay: Button = null;

    public init(): void {
        super.init();
        this._cengji = GameView_Cengji.UI;
        this.EventList.push();
    }
    protected onLoad(): void {
        super.onLoad();
        this.btnplay = find("center/btnplay", this.node).getComponent(Button);

    }

    start() {
        this.btnplay.node.on('click', this.onclick, this);

    }

    update(deltaTime: number) {

    }

    uiClose() {
        this.btnplay.node.off('click', this.onclick, this);
        super.uiClose();
    }

    private onclick(btn: Button) {
        SoundManager.Ins.playClick();
        switch (btn) {
            case this.btnplay:
                console.log("点击游戏开始");
                UIMgr.show(Game_FenBao1_Type.UIMatch,()=>{
                    this.uiClose();
                })
                break;
            default:
                break;
        }
    }
}


