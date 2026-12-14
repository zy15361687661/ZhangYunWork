import { _decorator, Component, find, Label, Node, ProgressBar } from 'cc';
import BaseView from '../../script/Base/BaseView';
import { GameView_Cengji } from '../../script/Message/UIMgr';
import UtilTool, { UtilMath } from '../../script/tool/UtilTools';
import ResMgr from '../../script/Message/ResMgr';
import { LoginData } from './LoginData';
const { ccclass, property } = _decorator;

@ccclass('UIlogin')
export class UIlogin extends BaseView {
    private lab: Label = null;
    private jdt: ProgressBar = null;
    private zhizhen: Node = null;
    private jdtW:number = 450;
    private zZinitposX:number = 0;
    
    public init(): void {
        super.init();
        this._cengji = GameView_Cengji.UI;
    }
    protected onLoad(): void {
        this.lab = this.node.getChildByName("Label").getComponent(Label);
        this.jdt = this.node.getChildByName("ProgressBar").getComponent(ProgressBar);
        this.zhizhen = this.node.getChildByName("zhizhen");
    }

    start() {
        this.zZinitposX = this.zhizhen.position.x;
        LoginData.Self.loadJson((val:number)=>{
            this.shezhiJdtVal(val);
            if(val >= 1){
                console.log("游戏资源加载完成");
            }
        });
    }

    update(deltaTime: number) {

    }

    private shezhiJdtVal(val:number){
        this.jdt.progress = val;
        this.lab.string = `${UtilTool.Math.bfbval3(val)}%`
        let jdt = val * this.jdtW;
        if(jdt < 0){
            jdt = 0;
        }else if(jdt > this.jdtW){
            jdt = this.jdtW;
        }
        const posX = this.zZinitposX + jdt;
        this.zhizhen.setPosition(posX,this.zhizhen.position.y);
    }
}


