from pathlib import Path
import hashlib
import json
import sys
import re

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE/'tools'))
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

assets = HERE.parent / 'v8' / 'ShipaiUnity' / 'Assets'
filenames = [assets / 'Campus' / 'CampusData.json', *sorted(assets.rglob('*.cs'))]

def required_text():
    text = ''
    for name in filenames:
        raw = name.read_text(encoding='utf-8-sig')
        if name.suffix == '.json':
            raw = json.dumps(json.loads(raw), ensure_ascii=False)
        else:
            raw = re.sub(r'\\u([A-Fa-f0-9]{4})', lambda m: chr(int(m[1], 16)), raw)
        text += raw
    return {ord(c) for c in text if c.isprintable() or c in '\u00a0\u3000'}

extras = '''
竖屏请将手机横过来继续左右摇杆拖动移动推到底奔跑右侧转动视角双指捏合缩放视野松开停止取消层选层进出切换第一三人称回到地面鸟瞰返回聚清园恢复显示隐藏界面操作更多查看地图楼层机位搜索输入编号选择地点天气声音阴影演出长联棋艺社隔板回家日常版选项镜头上一页下一页点按空白处退出轻触任意位置重新显示按钮手势设置蓝袍六月震八荒晴朗落日阵雨雨夜上行下行横向放置设备教程按住观察转身转向门口触控双击屏幕奔跑行走重置当前地图控制返回漫游向前靠近触发校园场景滑动安卓关闭选择电梯跳转到达状态页码恢复正在前往底部无匹配结果请输入楼名房号· × + − ‹ › 〈 〉 。 ， 、 ？ ！ “ ” ① ② — （ ）  / : – · …
华南师范大学附属中学石牌校区聚清园漫游 蓝袍六月震八荒
手机版横屏竖屏触控触摸界面设备适配自动旋转方向请将电话切换至横向查看摆放
打开关闭全屏进入退出继续返回开始重新启动安装启动加载中稍候
左右摇杆控制人物移动走路行走快跑慢跑奔跑冲刺推到底边缘拖拉按住轻触点击
双指捏合张开放大缩小远近缩放镜头上下左右滑动视角环绕查看转身转向平移
拍照截图分享保存相册隐藏显示菜单按钮连接导航下拉更多设置选择
转身开门关门出门电梯内选层前往楼梯楼层图位置当前位置鸟瞰俯视第一第三人称换视野
机位操作说明帮助移动快慢速步行速度灵敏度调节跟随双击长按连按单点任意处恢复取消
地图足迹前后退选项明暗模式轻量流畅均衡高清画质性能精致特效细腻高低刷新帧率优先
天气阴影环境音开关音量场景切换重置回到起点声音静音音效毕业长联横幅社团棋艺社日常
食堂隔板礼堂演出雨夜晚霞晴朗落日阵雨航拍进入离开交互传送角色视角方向锁定解除
搜索过滤筛选全部分类序号上页下页上一页下一页翻页清空输入跳转到达未找到匹配
记忆重置回归原位首页当前游览地点操作提示距离米秒自动步行摇杆区界面准星默认大小透明度
左右手模式开关风景观赏模式双摇杆右半屏左半屏调整焦距抬头低头上下左右任意区域
安卓苹果平板游戏浏览器未支持已禁用安全区域返回键重试运行测试预览适应拉伸比例
（）【】「」『』《》，。！？；：、·×÷−±–—→←↑↓↖↗↘↙▲▼△▽◀▶●○◎◇◆■□★☆✓✔✕✖＋－／％…～℃°©®¥￥
'''
source = HERE / 'NotoSansSC.ttf'
if '--check' in sys.argv:
    path = assets/'Resources'/'ShipaiSans.ttf'
    if not path.exists():
        path = HERE/'ShipaiSans.ttf'
    required = required_text()
    mapped = set(TTFont(path).getBestCmap())
    print(path, 'required', len(required), 'available', len(mapped), 'missing', ''.join(map(chr,sorted(required-mapped))))
    sys.exit(1 if required-mapped else 0)
assert hashlib.sha256(source.read_bytes()).hexdigest() == 'a3041811a78c361b1de50f953c805e0244951c21c5bd412f7232ef0d899af0da'
font = TTFont(source, recalcTimestamp=False)
required = required_text()
supported = set(font.getBestCmap())
assert not required - supported, sorted(chr(cp) for cp in required - supported)
chosen = required | (set(range(0x4e00, 0xa000)) & supported) | ((set(map(ord,extras)) | set(range(32,127)) | set(range(160,256))
                      | set(range(0xff01,0xff5f)) | {0x3000,0x2009,0x202f}) & supported)
opt = subset.Options()
opt.layout_features = []
opt.name_IDs = [0,1,2,3,4,5,6,7,8,9,10,11,13,14,16,17]
opt.name_languages = [0x0409]
opt.notdef_outline = True
processor = subset.Subsetter(options=opt)
processor.populate(unicodes=chosen)
processor.subset(font)
instantiateVariableFont(font, {'wght': 450}, inplace=True)
if 'STAT' in font:
    del font['STAT']
family = 'Shipai Sans'
for ident, text in {1:family, 2:'Regular', 3:'2.004;ShipaiSans-Regular', 4:family+' Regular',
    6:'ShipaiSans-Regular', 16:family, 17:'Regular'}.items():
    font['name'].setName(text, ident, 3,1,0x409)
font['OS/2'].usWeightClass = 450
out = HERE/'ShipaiSans.ttf'
temp = HERE/'ShipaiSans.tmp'
font.save(temp)
reloaded = TTFont(temp)
mapping = reloaded.getBestCmap()
assert 'fvar' not in reloaded and 'glyf' in reloaded and not chosen-set(mapping)
assert all(mapping[cp] != '.notdef' for cp in chosen)
print('Required:',len(required),'CJK:',sum(0x3400 <= cp <= 0x9fff for cp in required),
      'coverage:',len(mapping),'bytes:',temp.stat().st_size,'missing:',len(required-set(mapping)))
print('Unsupported optional symbols:', ''.join(c for c in sorted(set(extras)) if c.isprintable() and ord(c) not in supported))
reloaded.close()
temp.replace(out)
