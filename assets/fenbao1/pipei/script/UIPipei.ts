import { _decorator, Button, Component, find, instantiate, Label, Node, NodeEventType, ProgressBar, Sprite } from 'cc';
import { LoginData } from 'db://assets/login/script/LoginData';
import BaseView from 'db://assets/script/Base/BaseView';
import { SoundManager } from 'db://assets/script/Message/SoundManager';
import { Game_FenBao1_Type, Sound } from 'db://assets/script/Message/UIEnum';
import UIMgr, { GameView_Cengji } from 'db://assets/script/Message/UIMgr';
import UtilTool from 'db://assets/script/tool/UtilTools';
import { PiPeiModel } from './PiPeiModel';
import { ViewData } from 'db://assets/script/Model/ViewModel';

const { ccclass, property } = _decorator;

@ccclass('UIPipei')
export class UIPipei extends BaseView {
    /**敌人名称 */
    private dr_label: Label = null;
    /**敌人头像 */
    private dr_tx: Sprite = null;
    /**我的名称 */
    private my_label: Label = null;
    /**我的头像 */
    private my_tx: Sprite = null;
    /**匹配文案 */
    private pipeiLab: Label = null;

    /**匹配模型（提供随机名称） */
    private piPeiModel: PiPeiModel = new PiPeiModel();
    /**数据模型（提供头像加载） */
    private viewData: ViewData = new ViewData();
    /**匹配动画计时次数 */
    private pipeiTick: number = 0;
    /**是否正在匹配 */
    private isMatching: boolean = false;
    /**匹配累计时间 */
    private matchTime: number = 0;
    /**名称切换计时 */
    private nameTime: number = 0;
    /**滚动数量 */
    private gundongNum: number = 6;

    /**敌人信息节点 */
    private drNode: Node = null;
    /**滚动节点的父节点 */
    private f_gundongNode: Node = null;
    /**指定下标 */
    private zhidingIndex: number = 0;

    public spacing: number = 830;
    public resetBoundary: number = -1000;
    public duration: number = 3;
    public startSpeed: number = 9000;
    public minSpeed: number = 3000;
    public targetIndex: number = 0;
    public decayPerLoop: number = 2000;
    public decayFactor: number = 2000;

    private dwqunnum:number = 3;

    private labelNodes: Node[] = [];

    private currentSpeed: number = 0;
    private loopCount: number = 0;
    private isStopping: boolean = false;
    // 用于检测轮次：记录目标节点上一帧的位置
    private lastTargetX: number = 0;

    public init(): void {
        super.init();
        this._cengji = GameView_Cengji.UI;
        this.EventList.push();
    }
    protected onLoad(): void {
        super.onLoad();
        this.drNode = this.centerNode.getChildByName("diren");
        this.dr_label = this.drNode.getChildByName("Label").getComponent(Label);
        this.dr_tx = this.drNode.getChildByName("head").getComponent(Sprite);

        this.my_label = find("my/Label", this.centerNode).getComponent(Label);
        this.my_tx = find("my/head", this.centerNode).getComponent(Sprite);

        this.pipeiLab = this.centerNode.getChildByName("Label").getComponent(Label);
        this.f_gundongNode = this.centerNode.getChildByName("direnlist");
    }

    start() {

        for (let i = 0; i < this.gundongNum; i++) {
            const t_node = instantiate(this.drNode);
            t_node.parent = this.f_gundongNode;
            t_node.getChildByName("Label").getComponent(Label).string = `测试${i + 1}`
            const xPos = i * this.spacing;
            t_node.setPosition(xPos, 0, 0);
            this.labelNodes.push(t_node);
        }

        this.currentSpeed = this.startSpeed;
        this.lastTargetX = this.labelNodes[this.targetIndex].position.x;
        this.targetIndex = 1;
        this.playPipei();
    }

    update(deltaTime: number) {
        if (this.labelNodes.length === 0) return;

        // 1. 计算本帧移动距离
        let moveDist = this.currentSpeed * deltaTime;

        // 如果处于停止阶段，处理精准归位逻辑
        if (this.isStopping) {
            const targetNode = this.labelNodes[this.targetIndex];
            const distToZero = targetNode.position.x;
            
            // 如果距离非常近，直接对齐并结束
            if (Math.abs(distToZero) < 0.5) {
                this.forceAlignToZero();
                return;
            }

            // 在停止阶段，我们限制最大步长，确保平滑趋近于0，避免震荡
            // 这里依然使用 currentSpeed 作为参考，但步长不超过剩余距离
            const step = Math.sign(distToZero) * Math.min(Math.abs(distToZero), Math.max(this.currentSpeed * deltaTime, 1));
            moveDist = step;
        }

        // 2. 移动所有节点
        for (const node of this.labelNodes) {
            const pos = node.position;
            node.setPosition(pos.x - moveDist, pos.y, pos.z);
        }

        // 3. 循环重置逻辑 (核心修复：基于固定边界或相对位置)
        // 策略：找出当前所有节点中 X 坐标最大的节点 (最右侧)
        // 任何节点如果超出左边界 (resetBoundary)，就将其移动到最右侧节点的后面
        
        let maxRightX = -Infinity;
        for (const node of this.labelNodes) {
            if (node.position.x > maxRightX) {
                maxRightX = node.position.x;
            }
        }

        // 遍历检查是否需要重置
        for (const node of this.labelNodes) {
            // 条件：节点位置 <= 重置边界 (例如 -1000)
            // 或者更稳健的做法：如果节点在最右侧节点的左边超过一个总宽度的距离
            // 这里严格按照用户需求：超出 x <= -1000 时重置
            
            // 为了防止节点过多导致 -1000 处堆积，通常跑马灯是“头尾相接”。
            // 如果用户强制要求 -1000，我们使用：
            if (node.position.x <= this.resetBoundary) {
                // 放到最后一个label位置的后面
                // 注意：maxRightX 是当前帧移动后、重置前的最大值
                const newX = maxRightX + this.spacing;
                node.setPosition(newX, node.position.y, node.position.z);
                
                // 更新 maxRightX，确保如果有多个节点同时重置，它们会依次排开
                maxRightX = newX;
            }
        }

        // 4. 轮次检测与减速
        const targetNode = this.labelNodes[this.targetIndex];
        const currentTargetX = targetNode.position.x;

        if (!this.isStopping) {
            // 检测目标节点是否发生了“从左跳右”的重置
            // 如果当前X 比 上一帧X 大很多 (说明发生了重置跳跃)
            if (currentTargetX > this.lastTargetX + this.spacing) {
                this.onLoopCompleted();
            }
            
            // 更新上一帧位置
            this.lastTargetX = currentTargetX;

            // 检查是否达到最低速度，进入归位阶段
            if (this.currentSpeed <= this.minSpeed) {
                this.isStopping = true;
                console.log("进入精准归位阶段");
            }
        } else {
             // 停止阶段也要更新 lastTargetX 以防逻辑错误，虽然此时主要靠距离判断
             this.lastTargetX = currentTargetX;
        }

        // if (!this.isMatching) return;
        // this.matchTime += deltaTime;
        // this.nameTime += deltaTime;
        // if (this.nameTime >= 0.1) {
        //     this.nameTime -= 0.1;
        //     const nameId: number = UtilTool.Math.randomInt(1, 10);
        //     this.dr_label.string = this.piPeiModel.getName(nameId);
        // }
        // if (this.matchTime >= this.gundongTime) {
        //     this.onPipeiEnd();
        // }
    }

    uiClose() {
        const len = this.labelNodes.length;
        for (let i = len - 1; i >= 0; i--) {
            this.labelNodes[i].destroy();
        }
        super.uiClose();
    }


    /**
     * 播放匹配动画：5秒内随机刷新dr_label名称和匹配中..文案，
     * 结束后显示随机头像和随机名称，pipeiLab显示VS，延迟1秒调用gameplay
     */
    private playPipei() {
        this.isMatching = true;
        this.matchTime = 0;
        this.nameTime = 0;
        this.pipeiTick = 0;
        this.unschedule(this.onPipeiLabTick);
        this.unschedule(this.gameplay);
        this.pipeiLab.string = "匹配中";
        this.schedule(this.onPipeiLabTick, 0.5);
    }

    /**匹配文案每0.5秒循环一次 匹配中/./../... */
    private onPipeiLabTick() {
        this.pipeiTick++;
        let str: string = "匹配中";
        const dots: number = this.pipeiTick % 4;
        for (let i = 0; i < dots; i++) {
            str += ".";
        }
        this.pipeiLab.string = str;
    }

    /**匹配动画结束：显示随机头像和随机名称，并延迟1秒进入对局 */
    private onPipeiEnd() {
        this.isMatching = false;
        this.unschedule(this.onPipeiLabTick);
        const headId: number = UtilTool.Math.randomInt(1, 10);
        this.dr_label.string = this.piPeiModel.getName(headId);
        this.viewData.loadHead(headId, this.dr_tx);
        this.pipeiLab.string = "VS";
        this.scheduleOnce(this.gameplay, 1);
    }

    /**对局逻辑，后续处理 */
    private gameplay() {
        UIMgr.show(Game_FenBao1_Type.UIGame, () => {
            this.uiClose();
        })
    }

   private onLoopCompleted() {
        this.loopCount++;
        console.log(`完成第 ${this.loopCount} 轮`);

        // 计算衰减
        let decay = this.decayPerLoop;
        if (this.loopCount > this.dwqunnum) {
            decay *= this.decayFactor;
        }

        this.currentSpeed -= decay;
        if (this.currentSpeed < this.minSpeed) {
            this.currentSpeed = this.minSpeed;
        }
    }

    private forceAlignToZero() {
        const targetNode = this.labelNodes[this.targetIndex];
        const currentX = targetNode.position.x;
        const delta = -currentX; // 需要补偿的位移，使目标变为0

        for (const node of this.labelNodes) {
            const pos = node.position;
            node.setPosition(pos.x + delta, pos.y, pos.z);
        }

        this.currentSpeed = 0;
        this.enabled = false; // 停止组件更新
        console.log("跑马灯结束，目标已对齐至 x=0");
        // this.onPipeiEnd();
    }

    private onclick(btn: Button) {
        SoundManager.Ins.playClick();
        switch (btn) {
            // case this.btnplay:
            //     console.log("点击游戏开始");
            //     break;
            default:
                break;
        }
    }
}

// 定义存储节点和偏移量的接口
interface NodeOffsetData {
    node: Node;
    offset: number;
}


