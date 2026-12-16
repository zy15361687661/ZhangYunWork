# =============================================================
# Codex 全自动模式独立入口
# 用途：需要 Codex 自主执行文件操作（生成/修改/删除）时运行本脚本
# 参数：-a never 关闭人工审批；-s danger-full-access 放开文件系统沙箱
#       （当前 CLI 0.178.x 已移除 --full-auto，改用上述等价参数组合）
# 注意：本脚本为“全自动专用入口”，日常“先列方案-确认”工作请用普通 codex 会话。
# =============================================================

$ProjectRoot = "D:\work\cocoscreator\Duizhan\ZhangYunWork"
$CodexExe = "C:\Users\Administrator\AppData\Local\OpenAI\Codex\bin\45e19b7046936a1c\codex.exe"

Write-Host "==> 启动 Codex 全自动模式（工作目录: $ProjectRoot）" -ForegroundColor Yellow
& $CodexExe -a never -s danger-full-access -C $ProjectRoot
