import type { DictEntry, LookupResult, WordBreakdownItem } from '../types/models';
import { cleanWordToken, lookupWord } from './dictionary';

// Tuple: [phrase, pos, meaningZh, exampleEn?, exampleZh?]
const RAW_PHRASES: Array<[string, string, string, string?, string?]> = [
  // ===== 1. Conjunctions, Prepositional Phrases & Linking Expressions (连词与连接词组) =====
  ['as well as', 'conj.', '以及；和……一样；也', 'She speaks English as well as Chinese.', '她既会说英语，也会说中文。'],
  ['as soon as', 'conj.', '一……就……', 'Call me as soon as you get home.', '你一到家就给我打电话。'],
  ['as long as', 'conj.', '只要；长达……', 'You can play as long as you finish your homework.', '只要写完作业你就可以玩。'],
  ['as if', 'conj.', '好像；仿佛', 'It looks as if it is going to rain.', '看起来好像要下雨了。'],
  ['as though', 'conj.', '好像；仿佛'],
  ['as usual', 'phr.', '像往常一样', 'He woke up early as usual.', '他像往常一样很早就醒了。'],
  ['even though', 'conj.', '虽然；即使；尽管', 'Even though it rained, they kept walking.', '虽然下着雨，他们还是继续往前走。'],
  ['even if', 'conj.', '即使；哪怕', 'Never give up, even if it is hard.', '哪怕很难，也不要放弃。'],
  ['so that', 'conj.', '以便；为了；以至于', 'Speak slowly so that everyone can understand.', '说慢一点，好让每个人都能听懂。'],
  ['in order to', 'conj.', '为了；以便', 'He studied hard in order to learn more.', '他努力学习以学到更多知识。'],
  ['because of', 'prep.', '因为；由于', 'We stayed home because of the heavy rain.', '因为下大雨，我们待在家里。'],
  ['instead of', 'prep.', '代替；而不是', 'Work with nature instead of fighting it.', '顺应自然，而不是对抗自然。'],
  ['rather than', 'conj.', '而不是；宁可……也不……', 'Guide the river rather than blocking it.', '顺势引导河水，而不是堵住它。'],
  ['not only', 'conj.', '不仅；不但（常与 but also 连用）'],
  ['but also', 'conj.', '而且；也（常与 not only 连用）'],
  ['either or', 'conj.', '要么……要么……；或者……或者……'],
  ['neither nor', 'conj.', '既不……也不……'],
  ['no matter', 'conj.', '无论；不管'],
  ['in case', 'conj.', '以防；万一'],
  ['as far as', 'conj.', '就……而言；远到'],
  ['now that', 'conj.', '既然；由于'],
  ['so as to', 'conj.', '为了；以便'],
  ['whether or not', 'conj.', '无论是否；不管是不是'],
  ['if only', 'conj.', '要是……就好了'],
  ['what if', 'conj.', '要是……怎么办？'],
  ['even so', 'conj.', '即使如此；即便这样'],
  ['or else', 'conj.', '否则；要不然'],
  ['apart from', 'prep.', '除了……之外'],
  ['except for', 'prep.', '除了……以外'],
  ['such as', 'prep.', '例如；比如', 'I love fruits such as apples and oranges.', '我喜欢水果，比如苹果和橙子。'],
  ['for example', 'phr.', '例如；举例来说'],
  ['in fact', 'phr.', '事实上；其实'],
  ['after all', 'phr.', '毕竟；终究'],
  ['above all', 'phr.', '最重要的是；首先'],
  ['first of all', 'phr.', '首先；第一'],
  ['at first', 'phr.', '起初；一开始', 'At first, the water was very cold.', '一开始，水非常冷。'],
  ['at last', 'phr.', '终于；最后', 'At last, they reached the top of the hill.', '终于，他们到达了山顶。'],
  ['at least', 'phr.', '至少；起码'],
  ['at most', 'phr.', '至多；最多'],
  ['at once', 'phr.', '立刻；马上；同时'],
  ['at all', 'phr.', '根本；完全（常用于否定句或疑问句）', 'I am not tired at all.', '我一点也不累。'],
  ['not at all', 'phr.', '一点也不；不客气'],
  ['no longer', 'adv.', '不再', 'He is no longer afraid of the dark.', '他不再怕黑了。'],
  ['no more', 'adv.', '不再；没有更多了'],
  ['so far', 'phr.', '到目前为止'],
  ['by far', 'phr.', '到目前为止；远远地'],
  ['from now on', 'phr.', '从现在起；今后'],
  ['from then on', 'phr.', '从那时起'],
  ['just then', 'phr.', '就在那时', 'Just then, a little bird flew by.', '就在那时，一只小鸟飞了过去。'],
  ['just as', 'conj.', '正当……时候；正如', 'Just as the storm came, the bridge stood firm.', '正当暴风雨来临时，桥稳稳立住了。'],
  ['ever since', 'conj.', '从那以后一直'],
  ['right away', 'adv.', '立刻；马上', 'I will come right away!', '我马上就来！'],
  ['right now', 'adv.', '就在现在；马上', 'Let us start right now.', '我们现在就开始吧。'],
  ['right here', 'adv.', '就在这里', 'I am right here with you.', '我就在这里陪着你。'],
  ['right there', 'adv.', '就在那里'],
  ['by the way', 'phr.', '顺便说一下；对了'],
  ['on the other hand', 'phr.', '另一方面'],
  ['in the end', 'phr.', '最后；终于', 'In the end, everyone cheered happily.', '最后，大家都开心地欢呼起来。'],
  ['in the middle', 'phr.', '在中间'],
  ['in the middle of', 'prep.', '在……中间'],
  ['in front of', 'prep.', '在……前面', 'A tree stands in front of our house.', '我们房子前面有一棵树。'],
  ['next to', 'prep.', '紧挨着；在……旁边', 'Sit next to me.', '坐我旁边吧。'],
  ['close to', 'prep.', '靠近；接近'],
  ['far from', 'prep.', '离……远；远离'],
  ['far away', 'adv.', '遥远；在远处', 'Far away, the mountains look blue.', '远处，群山看起来蓝盈盈的。'],
  ['out of', 'prep.', '从……出来；离开；用完', 'The rabbit hopped out of the basket.', '小兔子从篮子里跳了出来。'],
  ['into the', 'prep.', '进入……里面'],
  ['all of', 'phr.', '所有的；全部的'],
  ['all of a sudden', 'phr.', '突然；猛地'],
  ['one of', 'phr.', '……之一', 'One of my favorite books is about pandas.', '我最喜欢的书之一是关于熊猫的。'],
  ['a lot', 'adv.', '很；非常；许多', 'Thank you a lot!', '非常感谢！'],
  ['a lot of', 'det.', '许多；大量的', 'There are a lot of stars tonight.', '今晚有很多星星。'],
  ['lots of', 'det.', '许多；大量', 'I want lots of cheese on my pizza!', '我想在披萨上放好多奶酪！'],
  ['plenty of', 'det.', '充足的；大量的'],
  ['a bit', 'adv.', '一点儿；稍微'],
  ['a bit of', 'det.', '一点点……'],
  ['a little', 'det./adv.', '一点；稍微', 'I feel a little better now.', '我现在感觉好一点了。'],
  ['a few', 'det.', '几个；一些（修饰可数名词）'],
  ['a piece of', 'phr.', '一块；一片；一张', 'Can I have a piece of bread?', '我能吃一片面包吗？'],
  ['a cup of', 'phr.', '一杯（茶/咖啡等）', 'Grandpa pours a cup of warm tea.', '爷爷倒了一杯热茶。'],
  ['a glass of', 'phr.', '一玻璃杯（水/牛奶等）'],
  ['a bottle of', 'phr.', '一瓶……'],
  ['a pair of', 'phr.', '一双；一对；一副'],
  ['a kind of', 'phr.', '一种……'],
  ['kind of', 'adv.', '有点儿；稍微'],
  ['sort of', 'adv.', '有点儿；几分'],
  ['hundreds of', 'det.', '数百个；成百上千的'],
  ['thousands of', 'det.', '数千个；成千上万的', 'Thousands of stars shine in the sky.', '成千上万颗星星在天空闪耀。'],
  ['millions of', 'det.', '数百万的'],
  ['each other', 'pron.', '互相；彼此', 'Good friends always help each other.', '好朋友总是互相帮助。'],
  ['one another', 'pron.', '互相；彼此'],
  ['more than', 'prep.', '多于；超过；不仅仅'],
  ['less than', 'prep.', '少于；不到'],
  ['other than', 'prep.', '除了……之外'],
  ['up to', 'prep.', '多达；直到；由……决定'],
  ['according to', 'prep.', '根据；按照'],
  ['thanks to', 'prep.', '多亏；由于'],
  ['due to', 'prep.', '由于；因为'],
  ['together with', 'prep.', '和……一起'],
  ['along with', 'prep.', '连同；与……一起'],
  ['of course', 'adv.', '当然；自然', 'Of course I can help you!', '我当然可以帮你！'],
  ['for sure', 'adv.', '肯定；一定'],
  ['in time', 'phr.', '及时'],
  ['on time', 'phr.', '准时；按时'],
  ['all day', 'adv.', '一整天'],
  ['all night', 'adv.', '整整一夜'],
  ['all the time', 'adv.', '一直；总是'],
  ['every day', 'adv.', '每天', 'Keep listening every day!', '每天坚持听！'],
  ['every single', 'det.', '每一个（强调全部）'],
  ['every time', 'conj.', '每一次；每当'],
  ['once upon a time', 'phr.', '从前；很久很久以前'],
  ['one day', 'adv.', '有一天；总有一天'],
  ['the next day', 'adv.', '第二天'],
  ['the next morning', 'adv.', '第二天早上'],
  ['next morning', 'adv.', '第二天早上'],
  ['day and night', 'adv.', '日日夜夜；昼夜不停'],
  ['again and again', 'adv.', '一次又一次；反复地'],
  ['more and more', 'adv.', '越来越……'],
  ['step by step', 'adv.', '一步一步地；循序渐进'],
  ['side by side', 'adv.', '并排；肩并肩'],
  ['hand in hand', 'adv.', '手拉手'],
  ['face to face', 'adv.', '面对面'],
  ['little by little', 'adv.', '一点一点地；逐渐地'],
  ['up and down', 'adv.', '上上下下；来来回回'],
  ['back and forth', 'adv.', '来回地；反复地'],
  ['here and there', 'adv.', '到处；各处'],
  ['now and then', 'adv.', '偶尔；时不时'],
  ['over and over', 'adv.', '一遍又一遍地'],
  ['sooner or later', 'adv.', '迟早；早晚'],
  ['more or less', 'adv.', '或多或少；大约'],
  ['by oneself', 'phr.', '独自；靠自己'],
  ['by myself', 'phr.', '我自己；独自', 'I can do it by myself!', '我自己就能做！'],
  ['by yourself', 'phr.', '你自己；独自', 'You are riding by yourself!', '你在自己骑呢！'],
  ['by himself', 'phr.', '他自己；独自'],
  ['by herself', 'phr.', '她自己；独自'],
  ['by ourselves', 'phr.', '我们自己'],
  ['by themselves', 'phr.', '他们自己'],
  ['high above', 'prep.', '高高在……上方'],
  ['high in', 'prep.', '高高在……中'],
  ['back to', 'prep.', '回到……'],
  ['straight to', 'prep.', '径直去……'],
  ['straight into', 'prep.', '径直进入……'],
  ['just like', 'prep.', '就像……一样'],
  ['at home', 'phr.', '在家里'],
  ['at school', 'phr.', '在学校'],
  ['at work', 'phr.', '在工作；在上班'],
  ['at night', 'phr.', '在夜晚'],
  ['at noon', 'phr.', '在中午'],
  ['in the morning', 'phr.', '在早上；在上午'],
  ['in the afternoon', 'phr.', '在下午'],
  ['in the evening', 'phr.', '在晚上；在傍晚'],
  ['on weekends', 'phr.', '在周末'],
  ['on the weekend', 'phr.', '在周末'],
  ['at the weekend', 'phr.', '在周末'],
  ['on foot', 'phr.', '步行；走路'],
  ['by bus', 'phr.', '乘公交车'],
  ['by bike', 'phr.', '骑自行车'],
  ['by car', 'phr.', '坐小汽车'],
  ['by train', 'phr.', '乘火车'],
  ['by plane', 'phr.', '乘飞机'],
  ['by subway', 'phr.', '乘地铁'],
  ['by mistake', 'phr.', '错误地；不小心'],
  ['by accident', 'phr.', '偶然地；意外地'],
  ['in a hurry', 'phr.', '匆忙地；赶时间'],
  ['in danger', 'phr.', '处于危险中'],
  ['in trouble', 'phr.', '遇到麻烦'],
  ['in peace', 'phr.', '和平地；平静地'],
  ['in harmony', 'phr.', '和谐地'],
  ['in harmony with', 'prep.', '与……和谐共处', 'Work in harmony with nature.', '与大自然和谐共处。'],
  ['in silence', 'phr.', '安静地；沉默地'],
  ['in surprise', 'phr.', '惊讶地'],
  ['in total', 'phr.', '总共；合计'],
  ['on sale', 'phr.', '特价出售；打折'],
  ['on fire', 'phr.', '着火；燃烧中'],
  ['on duty', 'phr.', '值日；值班'],
  ['on purpose', 'phr.', '故意地'],
  ['out loud', 'adv.', '大声地；出声地'],
  ['under water', 'phr.', '在水下'],

  // ===== 2. High-Frequency Phrasal Verbs & Verb Collocations (常用动词短语/组合词) =====
  ['wake up', 'phr.', '醒来；叫醒', 'Wake up! It is time for school.', '醒醒！该上学了。'],
  ['get up', 'phr.', '起床；站起来', 'I get up at seven every morning.', '我每天早上七点起床。'],
  ['stand up', 'phr.', '站起来；起立'],
  ['sit down', 'phr.', '坐下', 'Please sit down.', '请坐。'],
  ['lie down', 'phr.', '躺下'],
  ['put on', 'phr.', '穿上；戴上', 'Put on your coat. It is cold.', '穿上外套，天很冷。'],
  ['take off', 'phr.', '脱下（衣服/鞋）；（飞机）起飞', 'Take off your wet shoes.', '把湿鞋子脱掉。'],
  ['put away', 'phr.', '收好；放回原处', 'Put away your toys after playing.', '玩完后把玩具收好。'],
  ['put down', 'phr.', '放下'],
  ['put out', 'phr.', '扑灭；伸出'],
  ['pick up', 'phr.', '捡起；拾起；接（人）', 'Please pick up the paper on the floor.', '请把地上的纸捡起来。'],
  ['give up', 'phr.', '放弃', 'Never give up!', '永不放弃！'],
  ['give back', 'phr.', '归还；还给'],
  ['give out', 'phr.', '分发；发出'],
  ['give away', 'phr.', '赠送；泄露'],
  ['come in', 'phr.', '进来', 'Can I come in, please?', '请问我可以进来吗？'],
  ['come out', 'phr.', '出来；出版；开花', 'The stars came out after the rain.', '雨后星星出来了。'],
  ['come on', 'phr.', '加油；快点；来吧', 'Come on! Let us play together!', '来吧！我们一起玩！'],
  ['come back', 'phr.', '回来', 'Come back before dinner.', '晚饭前回来。'],
  ['come over', 'phr.', '顺便来访；过来'],
  ['come from', 'phr.', '来自', 'Where do you come from?', '你来自哪里？'],
  ['come true', 'phr.', '实现；成真', 'Your dream will come true.', '你的梦想会实现的。'],
  ['come here', 'phr.', '过来；到这里来'],
  ['go out', 'phr.', '出去；外出', 'Let us go out and play.', '我们出去玩吧。'],
  ['go back', 'phr.', '回去；返回'],
  ['go on', 'phr.', '继续；发生'],
  ['go away', 'phr.', '走开；离开'],
  ['go ahead', 'phr.', '请说；继续；往前走', 'Yes, go ahead.', '好的，请说。'],
  ['go home', 'phr.', '回家'],
  ['go to bed', 'phr.', '上床睡觉', 'It is time to go to bed.', '该上床睡觉了。'],
  ['go to school', 'phr.', '去上学'],
  ['go to sleep', 'phr.', '去睡觉；入睡'],
  ['go for a walk', 'phr.', '去散步'],
  ['go shopping', 'phr.', '去购物；去逛街'],
  ['go swimming', 'phr.', '去游泳'],
  ['go down', 'phr.', '下降；落下', 'The sun goes down behind the hills.', '太阳落到山丘后面了。'],
  ['go up', 'phr.', '上升；往上去'],
  ['look at', 'phr.', '看；注视', 'Look at the bright stars!', '看那些明亮的星星！'],
  ['look for', 'phr.', '寻找', 'What are you looking for?', '你在找什么？'],
  ['look after', 'phr.', '照顾；照看', 'I help look after my little sister.', '我帮忙照顾我的小妹妹。'],
  ['look like', 'phr.', '看起来像', 'The cloud looks like a cute rabbit.', '那朵云看起来像一只可爱的兔子。'],
  ['look out', 'phr.', '当心；小心；向外看'],
  ['look up', 'phr.', '向上看；查阅（字典）'],
  ['look around', 'phr.', '环顾四周'],
  ['look forward to', 'phr.', '期待；盼望'],
  ['turn on', 'phr.', '打开（电器/灯/水龙头）', 'Can you turn on the fan?', '你能打开风扇吗？'],
  ['turn off', 'phr.', '关掉（电器/灯/水龙头）', 'Please turn off the TV.', '请把电视关掉。'],
  ['turn up', 'phr.', '调大（音量）；出现'],
  ['turn down', 'phr.', '调小（音量）；拒绝'],
  ['turn around', 'phr.', '转身；调头'],
  ['turn into', 'phr.', '变成；转化为', 'The caterpillar turned into a butterfly.', '毛毛虫变成了蝴蝶。'],
  ['turn back', 'phr.', '折返；回头'],
  ['take care', 'phr.', '保重；小心', 'Take care! See you soon.', '保重！很快再见。'],
  ['take care of', 'phr.', '照顾；照料', 'Take care of your little pet.', '照顾好你的小宠物。'],
  ['take a look', 'phr.', '看一看'],
  ['take a rest', 'phr.', '休息一下', 'Take a rest, Grandpa.', '爷爷，休息一下吧。'],
  ['take a break', 'phr.', '休息一会儿'],
  ['take a bath', 'phr.', '泡澡；洗澡'],
  ['take a shower', 'phr.', '淋浴；洗澡'],
  ['take a walk', 'phr.', '散步'],
  ['take a picture', 'phr.', '拍照'],
  ['take a photo', 'phr.', '拍照片'],
  ['take a deep breath', 'phr.', '深呼吸', 'Take a deep breath and calm down.', '深呼吸，冷静一下。'],
  ['take a bus', 'phr.', '坐公交车'],
  ['take the subway', 'phr.', '坐地铁'],
  ['take out', 'phr.', '拿出；取出'],
  ['take turns', 'phr.', '轮流', 'Let us take turns on the swing.', '我们轮流荡秋千吧。'],
  ['take place', 'phr.', '发生；举行'],
  ['take part in', 'phr.', '参加；参与'],
  ['find out', 'phr.', '查明；发现；弄清楚'],
  ['work out', 'phr.', '解决；算出；锻炼'],
  ['figure out', 'phr.', '想明白；弄清楚'],
  ['point out', 'phr.', '指出'],
  ['point to', 'phr.', '指向', 'Lin pointed to the flowing river.', '林指向奔流的河水。'],
  ['point at', 'phr.', '指着'],
  ['run away', 'phr.', '跑开；逃跑'],
  ['run out', 'phr.', '用完；跑出去'],
  ['run out of', 'phr.', '用完；耗尽'],
  ['run into', 'phr.', '偶遇；撞上'],
  ['fall down', 'phr.', '摔倒；倒塌'],
  ['fall off', 'phr.', '从……掉下来'],
  ['fall asleep', 'phr.', '入睡；睡着'],
  ['grow up', 'phr.', '长大；成长'],
  ['hurry up', 'phr.', '快点；赶快', 'Hurry up! We will be late.', '快点！我们要迟到了。'],
  ['cheer up', 'phr.', '振作起来；开心点'],
  ['clean up', 'phr.', '打扫干净；收拾'],
  ['tidy up', 'phr.', '整理；收拾整齐'],
  ['wash up', 'phr.', '洗漱；洗碗'],
  ['dry off', 'phr.', '擦干；晾干', 'Let us go home and dry off.', '我们回家擦干吧。'],
  ['dress up', 'phr.', '盛装打扮；装扮'],
  ['warm up', 'phr.', '热身；暖和起来'],
  ['make up', 'phr.', '编造；组成；和好'],
  ['make sure', 'phr.', '确保；一定要'],
  ['make friends', 'phr.', '交朋友'],
  ['make a wish', 'phr.', '许个愿'],
  ['make a mistake', 'phr.', '犯错'],
  ['make noise', 'phr.', '制造噪音；吵闹'],
  ['make a noise', 'phr.', '发出声音；吵闹'],
  ['make fun of', 'phr.', '取笑；嘲弄'],
  ['set up', 'phr.', '建立；搭起'],
  ['set off', 'phr.', '出发；燃放'],
  ['set out', 'phr.', '出发；开始'],
  ['show up', 'phr.', '出现；露面'],
  ['show off', 'phr.', '炫耀'],
  ['stay up', 'phr.', '熬夜；不睡觉'],
  ['stay away', 'phr.', '远离；不靠近'],
  ['keep on', 'phr.', '继续；坚持'],
  ['keep up', 'phr.', '跟上；保持'],
  ['keep going', 'phr.', '继续前进；坚持下去', 'Hold on and keep going.', '扶好，继续骑。'],
  ['keep quiet', 'phr.', '保持安静'],
  ['keep in touch', 'phr.', '保持联系'],
  ['hold on', 'phr.', '抓紧；稍等；坚持住', 'Hold on to your hat!', '抓好你的帽子！'],
  ['hold up', 'phr.', '举起；耽搁'],
  ['hang up', 'phr.', '挂断（电话）；挂起来'],
  ['hang out', 'phr.', '出去玩；闲逛'],
  ['hang on', 'phr.', '抓紧；等一下'],
  ['let go', 'phr.', '放手；松手', 'Do not let go!', '别松手！'],
  ['let in', 'phr.', '让……进来'],
  ['let out', 'phr.', '放出；发出（声音）'],
  ['break down', 'phr.', '出故障；坏掉'],
  ['break into', 'phr.', '闯入；突然开始'],
  ['cut down', 'phr.', '砍倒；减少'],
  ['cut off', 'phr.', '切断；中断'],
  ['cut out', 'phr.', '剪下；停止'],
  ['pass by', 'phr.', '经过；路过'],
  ['pay attention', 'phr.', '注意；专心'],
  ['pay attention to', 'phr.', '注意……；留心……'],
  ['pay for', 'phr.', '为……付款'],
  ['wait for', 'phr.', '等待；等候', 'Wait for me!', '等等我！'],
  ['ask for', 'phr.', '请求；要……'],
  ['care for', 'phr.', '照顾；喜欢'],
  ['care about', 'phr.', '关心；在乎'],
  ['think about', 'phr.', '思考；考虑'],
  ['think of', 'phr.', '想起；认为'],
  ['talk about', 'phr.', '谈论；讨论'],
  ['talk to', 'phr.', '和……说话'],
  ['talk with', 'phr.', '与……交谈'],
  ['listen to', 'phr.', '听；倾听', 'Listen to the gentle rain.', '听听轻柔的雨声。'],
  ['belong to', 'phr.', '属于'],
  ['agree with', 'phr.', '同意（某人的观点）'],
  ['play with', 'phr.', '和……一起玩', 'I play with my friends on weekends.', '我周末和朋友们一起玩。'],
  ['help with', 'phr.', '帮忙做……'],
  ['deal with', 'phr.', '处理；应对'],
  ['fill with', 'phr.', '装满；充满'],
  ['be filled with', 'phr.', '装满了……；充满……'],
  ['be full of', 'phr.', '充满……；满是……', 'The basket is full of yummy food.', '篮子里装满了美味的食物。'],
  ['full of', 'phr.', '充满……的；满是……的'],
  ['be good at', 'phr.', '擅长……', 'You are good at flying kites!', '你很擅长放风筝！'],
  ['good at', 'phr.', '擅长……'],
  ['be proud of', 'phr.', '为……感到骄傲', 'I am so proud of you.', '我真为你骄傲。'],
  ['proud of', 'phr.', '为……感到骄傲'],
  ['be afraid of', 'phr.', '害怕……'],
  ['afraid of', 'phr.', '害怕……'],
  ['be ready for', 'phr.', '准备好做……', 'Are you ready for school?', '准备好去上学了吗？'],
  ['ready for', 'phr.', '准备好……'],
  ['be late for', 'phr.', '做……迟到'],
  ['be careful', 'phr.', '小心；当心'],
  ['be kind to', 'phr.', '对……友善'],
  ['be interested in', 'phr.', '对……感兴趣'],
  ['be excited about', 'phr.', '对……感到兴奋'],
  ['be worried about', 'phr.', '为……担心'],
  ['be made of', 'phr.', '由……制成'],
  ['be able to', 'phr.', '能够；会'],
  ['have to', 'phr.', '必须；不得不'],
  ['used to', 'phr.', '过去常常'],
  ['want to', 'phr.', '想要（做某事）', 'I want to ride a bike.', '我想骑自行车。'],
  ['need to', 'phr.', '需要（做某事）'],
  ['try to', 'phr.', '尽力；试着（做某事）'],
  ['try on', 'phr.', '试穿'],
  ['try out', 'phr.', '试用；测试'],
  ['have fun', 'phr.', '玩得开心', 'Let us have fun!', '我们开心地玩吧！'],
  ['have a good time', 'phr.', '玩得愉快；过得开心'],
  ['have a good day', 'phr.', '祝你今天愉快', 'Bye! Have a good day!', '再见！祝你今天愉快！'],
  ['have a nice day', 'phr.', '祝你度过美好的一天'],
  ['have a look', 'phr.', '看一看'],
  ['have a rest', 'phr.', '休息一下'],
  ['have a cold', 'phr.', '感冒'],
  ['have a fever', 'phr.', '发烧'],
  ['have a headache', 'phr.', '头疼'],
  ['have breakfast', 'phr.', '吃早餐'],
  ['have lunch', 'phr.', '吃午饭'],
  ['have dinner', 'phr.', '吃晚饭'],
  ['do homework', 'phr.', '做作业'],
  ['do chores', 'phr.', '做家务'],
  ['do sports', 'phr.', '做运动'],
  ["do one's best", 'phr.', '尽某人最大努力'],
  ['brush teeth', 'phr.', '刷牙'],
  ['wash hands', 'phr.', '洗手'],
  ['catch a cold', 'phr.', '着凉；感冒'],
  ['catch up', 'phr.', '赶上；追上'],
  ['catch up with', 'phr.', '赶上……'],
  ['get ready', 'phr.', '准备好'],
  ['get dressed', 'phr.', '穿好衣服'],
  ['get lost', 'phr.', '迷路'],
  ['get on', 'phr.', '上车；进展'],
  ['get off', 'phr.', '下车'],
  ['get into', 'phr.', '进入；上（小汽车）'],
  ['get out', 'phr.', '出去；出来'],
  ['get out of', 'phr.', '从……出来；摆脱'],
  ['get back', 'phr.', '回来；拿回'],
  ['get home', 'phr.', '到家'],
  ['get along', 'phr.', '相处；进展'],
  ['get along with', 'phr.', '与……相处融洽'],
  ['get better', 'phr.', '好转；变得更好', 'Your English is getting better.', '你的英语越来越好了。'],
  ['get together', 'phr.', '聚在一起；团聚'],
  ['get wet', 'phr.', '弄湿；淋湿'],
  ['get hurt', 'phr.', '受伤'],
  ['write down', 'phr.', '写下；记下'],
  ['slow down', 'phr.', '慢下来；减速'],
  ['calm down', 'phr.', '冷静下来'],
  ['cool down', 'phr.', '凉快下来；冷静'],
  ['open up', 'phr.', '打开；敞开心扉'],
  ['blow out', 'phr.', '吹灭（蜡烛等）'],
  ['blow away', 'phr.', '吹走'],
  ['fly away', 'phr.', '飞走'],
  ['walk away', 'phr.', '走开'],
  ['jump up', 'phr.', '跳起来'],
  ['climb up', 'phr.', '爬上去'],
  ['reach out', 'phr.', '伸出手；联系'],
  ['spread out', 'phr.', '铺开；展开'],
  ['check out', 'phr.', '查看；结账'],
  ['line up', 'phr.', '排队'],
  ['pack up', 'phr.', '收拾行李；打包'],
  ['light up', 'phr.', '点亮；亮起来'],
  ['mix up', 'phr.', '混淆；弄混'],
  ['end up', 'phr.', '最终成为；结果'],
  ['throw away', 'phr.', '扔掉'],
  ['knock on', 'phr.', '敲（门/窗）'],
  ['knock at', 'phr.', '敲（门）'],
  ['step on', 'phr.', '踩在……上'],
  ['smile at', 'phr.', '冲……微笑'],
  ['laugh at', 'phr.', '嘲笑'],
  ['wave goodbye', 'phr.', '挥手告别'],
  ['say hello', 'phr.', '打招呼；问好'],
  ['say goodbye', 'phr.', '道别；说再见'],
  ['say sorry', 'phr.', '道歉；说对不起'],
  ['tell a story', 'phr.', '讲故事'],
  ['tell the truth', 'phr.', '说实话'],
  ['ride a bike', 'phr.', '骑自行车'],
  ['fly a kite', 'phr.', '放风筝'],
  ['read a book', 'phr.', '读书'],
  ['watch tv', 'phr.', '看电视'],
  ['listen to music', 'phr.', '听音乐'],
  ['play games', 'phr.', '玩游戏'],
  ['play football', 'phr.', '踢足球'],
  ['play basketball', 'phr.', '打篮球'],
  ['play soccer', 'phr.', '踢足球'],
  ['play the piano', 'phr.', '弹钢琴'],
  ['repeat after me', 'phr.', '跟我读；跟我念', 'Sure. Repeat after me.', '当然。跟我读。'],
  ['breathe in', 'phr.', '吸气'],
  ['breathe out', 'phr.', '呼气'],
  ['return home', 'phr.', '回家；返回家园'],
  ['land on', 'phr.', '降落在；落在……上'],
  ['roll down', 'phr.', '滚下来'],

  // ===== 3. High-Frequency Everyday Spoken Phrases (日常高频口语) =====
  ['good morning', 'phr.', '早上好', 'Good morning, Mom!', '妈妈，早上好！'],
  ['good afternoon', 'phr.', '下午好'],
  ['good evening', 'phr.', '晚上好'],
  ['good night', 'phr.', '晚安'],
  ['good luck', 'phr.', '祝你好运'],
  ['good job', 'phr.', '干得好；真棒', 'Good job!', '真棒！'],
  ['great job', 'phr.', '做得太棒了'],
  ['well done', 'phr.', '干得好；做得不错'],
  ['good idea', 'phr.', '好主意'],
  ['nice to meet you', 'phr.', '很高兴认识你', 'Hi, Amy. Nice to meet you.', '你好，艾米。很高兴认识你。'],
  ['how are you', 'phr.', '你好吗？'],
  ['how old', 'phr.', '几岁；多大年纪', 'How old are you?', '你几岁了？'],
  ['how much', 'phr.', '多少钱；多少（修饰不可数名词）', 'How much is it?', '这个多少钱？'],
  ['how many', 'phr.', '多少（修饰可数名词）', 'How many birds do you see?', '你看见多少只鸟？'],
  ['how long', 'phr.', '多长；多久'],
  ['how often', 'phr.', '多久一次'],
  ['how far', 'phr.', '多远'],
  ['how about', 'phr.', '……怎么样？（提建议）', 'How about some mushrooms?', '放点蘑菇怎么样？'],
  ['what about', 'phr.', '……怎么样？那……呢？'],
  ['what time', 'phr.', '几点了；什么时候'],
  ['what color', 'phr.', '什么颜色'],
  ['what kind', 'phr.', '什么种类'],
  ["what's wrong", 'phr.', '怎么了？出什么事了？', "Sure. What's wrong?", '当然，怎么了？'],
  ['what is wrong', 'phr.', '怎么了？出什么事了？'],
  ["what's the matter", 'phr.', '怎么了？有什么事？'],
  ['what is the matter', 'phr.', '怎么了？有什么事？'],
  ["what's up", 'phr.', '怎么了？近来如何？'],
  ["how's it going", 'phr.', '最近怎么样？进展如何？'],
  ['excuse me', 'phr.', '打扰一下；劳驾；对不起', 'Excuse me, can I come in?', '打扰一下，我可以进来吗？'],
  ['thank you', 'phr.', '谢谢你'],
  ['thanks a lot', 'phr.', '非常感谢；多谢'],
  ['thank you so much', 'phr.', '太感谢你了'],
  ["you're welcome", 'phr.', '不客气；不用谢'],
  ['you are welcome', 'phr.', '不客气；不用谢'],
  ['no problem', 'phr.', '没问题；不客气'],
  ['never mind', 'phr.', '没关系；别介意'],
  ["that's okay", 'phr.', '没关系；不要紧'],
  ["it's all right", 'phr.', '没关系；没事了'],
  ['all right', 'phr.', '好的；没关系；行'],
  ['no way', 'phr.', '不可能；没门'],
  ['here you are', 'phr.', '给你（递东西时说）'],
  ['here you go', 'phr.', '给你；拿着吧'],
  ['see you', 'phr.', '再见；回头见'],
  ['see you later', 'phr.', '待会儿见；回头见'],
  ['see you soon', 'phr.', '很快再见'],
  ['see you tomorrow', 'phr.', '明天见'],
  ['see you next time', 'phr.', '下次见'],
  ['see you next week', 'phr.', '下周见'],
  ['me too', 'phr.', '我也是'],
  ['you too', 'phr.', '你也是'],
  ['over there', 'adv.', '在那边'],
  ['over here', 'adv.', '在这边'],
  ['just a minute', 'phr.', '等一下；稍等片刻'],
  ['just a second', 'phr.', '稍等一秒；马上'],
  ['wait a minute', 'phr.', '等一下'],
  ['wait a second', 'phr.', '等一秒钟'],
  ['not yet', 'adv.', '还没有'],
  ['not bad', 'phr.', '还不错'],
  ['pretty good', 'phr.', '挺好的；相当不错'],
  ['so much', 'adv.', '如此多；非常'],
  ['so many', 'det.', '如此多的'],
  ['too much', 'det./adv.', '太多（修饰不可数名词）'],
  ['too many', 'det.', '太多（修饰可数名词）'],
  ['there is', 'phr.', '有（单数/不可数）', 'There is a red bird in the tree.', '树上有一只小红鸟。'],
  ['there are', 'phr.', '有（复数）', 'There are many stars in the sky.', '天空中有许多星星。'],
  ['there was', 'phr.', '（过去）有（单数）'],
  ['there were', 'phr.', '（过去）有（复数）'],
  ['it is time', 'phr.', '到……的时间了', 'It is time for breakfast!', '该吃早餐啦！'],
  ['time for', 'phr.', '到了……的时间'],
  ['time to', 'phr.', '到了做……的时间'],
  ['would like', 'phr.', '想要（比 want 更礼貌）'],
  ['would you like', 'phr.', '你想要……吗？'],
  ["i'd like", 'phr.', '我想要……', "I'd like some bananas.", '我想要一些香蕉。'],
  ['let us', 'phr.', '让我们……'],
  ["let's go", 'phr.', '我们走吧！'],
  ['let me', 'phr.', '让我……'],
  ['let me see', 'phr.', '让我想想；让我看看'],
  ['let me try', 'phr.', '让我试试'],
  ['why not', 'phr.', '为什么不呢？好啊！'],
  ['anything else', 'phr.', '还要别的吗？还有其他事吗？'],
  ['like this', 'phr.', '像这样', 'Like this?', '像这样吗？'],
  ['oh no', 'interj.', '哦不；糟糕'],
  ['my dear', 'n.', '亲爱的；我的宝贝'],
  ['super star', 'n.', '超级明星'],
  ['merry christmas', 'phr.', '圣诞快乐'],
  ['happy birthday', 'phr.', '生日快乐'],
  ['happy new year', 'phr.', '新年快乐'],
  ["happy children's day", 'phr.', '儿童节快乐'],
  ['years old', 'phr.', '……岁', 'I am nine years old.', '我九岁了。'],
  ['year old', 'phr.', '……岁的'],
  ['do not', 'aux.', '不要；不（don\'t 的完整形式）'],
  ['does not', 'aux.', '不（doesn\'t 的完整形式）'],
  ['did not', 'aux.', '没有（didn\'t 的完整形式）'],
  ['could not', 'aux.', '不能；无法'],
  ['will not', 'aux.', '不会；将不'],
  ['should not', 'aux.', '不应该'],
  ['practice makes perfect', 'phr.', '熟能生巧'],

  // ===== 4. Compound Nouns, Daily Objects & Story Terms (组合词与故事专有名词) =====
  ['ice cream', 'n.', '冰淇淋', 'Let us get some ice cream!', '我们去买冰淇淋吧！'],
  ['orange juice', 'n.', '橙汁'],
  ['apple juice', 'n.', '苹果汁'],
  ['hot dog', 'n.', '热狗'],
  ['french fries', 'n.', '炸薯条'],
  ['fried rice', 'n.', '炒饭'],
  ['fried egg', 'n.', '煎蛋'],
  ['green tea', 'n.', '绿茶'],
  ['black tea', 'n.', '红茶'],
  ['milk tea', 'n.', '奶茶'],
  ['peanut butter', 'n.', '花生酱'],
  ['chocolate cake', 'n.', '巧克力蛋糕'],
  ['birthday cake', 'n.', '生日蛋糕'],
  ['birthday party', 'n.', '生日派对'],
  ['school bag', 'n.', '书包'],
  ['pencil case', 'n.', '文具盒；铅笔袋'],
  ['pencil box', 'n.', '铅笔盒'],
  ['living room', 'n.', '客厅'],
  ['dining room', 'n.', '餐厅'],
  ['bus stop', 'n.', '公交车站'],
  ['train station', 'n.', '火车站'],
  ['subway station', 'n.', '地铁站'],
  ['post office', 'n.', '邮局'],
  ['police station', 'n.', '警察局'],
  ['fire station', 'n.', '消防站'],
  ['amusement park', 'n.', '游乐园'],
  ['water park', 'n.', '水上乐园'],
  ['swimming pool', 'n.', '游泳池'],
  ['shopping mall', 'n.', '购物中心；大商场'],
  ['grocery store', 'n.', '杂货店；超市'],
  ['book store', 'n.', '书店'],
  ['coffee shop', 'n.', '咖啡店'],
  ['toy shop', 'n.', '玩具店'],
  ['pet shop', 'n.', '宠物店'],
  ['fruit shop', 'n.', '水果店'],
  ['movie theater', 'n.', '电影院'],
  ['alarm clock', 'n.', '闹钟'],
  ['cell phone', 'n.', '手机'],
  ['mobile phone', 'n.', '移动电话；手机'],
  ['video game', 'n.', '电子游戏'],
  ['board game', 'n.', '桌游；棋盘游戏'],
  ['comic book', 'n.', '漫画书'],
  ['picture book', 'n.', '绘本；图画书'],
  ['story book', 'n.', '故事书'],
  ['fairy tale', 'n.', '童话故事'],
  ['solar system', 'n.', '太阳系'],
  ['outer space', 'n.', '外太空'],
  ['milky way', 'n.', '银河'],
  ['shooting star', 'n.', '流星'],
  ['full moon', 'n.', '满月；圆月'],
  ['new year', 'n.', '新年'],
  ['spring festival', 'n.', '春节'],
  ['mid-autumn festival', 'n.', '中秋节'],
  ["children's day", 'n.', '儿童节'],
  ["mother's day", 'n.', '母亲节'],
  ["father's day", 'n.', '父亲节'],
  ["teachers' day", 'n.', '教师节'],
  ['christmas day', 'n.', '圣诞节'],
  ['christmas tree', 'n.', '圣诞树'],
  ['dragon boat', 'n.', '龙舟'],
  ['paper boat', 'n.', '纸船'],
  ['paper plane', 'n.', '纸飞机'],
  ['stepping stone', 'n.', '汀步石；踏脚石'],
  ['stepping stones', 'n.', '汀步石；踏脚石'],
  ['bamboo forest', 'n.', '竹林'],
  ['bamboo basket', 'n.', '竹篮；竹筐'],
  ['bamboo bridge', 'n.', '竹桥'],
  ['picnic basket', 'n.', '野餐篮'],
  ['rain boots', 'n.', '雨靴'],
  ['snowball fight', 'n.', '打雪仗'],
  ['hide and seek', 'n.', '捉迷藏'],
  ['jump rope', 'n.', '跳绳'],
  ['tug of war', 'n.', '拔河'],
  ['rock climbing', 'n.', '攀岩'],
  ['school bus', 'n.', '校车'],
  ['fire truck', 'n.', '消防车'],
  ['traffic light', 'n.', '红绿灯；交通信号灯'],
  ['zebra crossing', 'n.', '斑马线'],
  ['parking lot', 'n.', '停车场'],
  ['first aid', 'n.', '急救'],
  ['primary school', 'n.', '小学'],
  ['elementary school', 'n.', '小学'],
  ['middle school', 'n.', '中学'],
  ['high school', 'n.', '高中'],
  ['dining table', 'n.', '餐桌'],
  ['coffee table', 'n.', '茶几'],
  ['giant panda', 'n.', '大熊猫'],
  ['baby panda', 'n.', '熊猫宝宝'],
  ['red panda', 'n.', '小熊猫'],
  ['polar bear', 'n.', '北极熊'],
  ['sea turtle', 'n.', '海龟'],
  ['monkey king', 'n.', '美猴王；孙悟空'],
  ['sichuan opera', 'n.', '川剧'],
  ['pixel world', 'n.', '像素世界'],
  ['magic brush', 'n.', '神笔'],
  ['great wall', 'n.', '长城'],
  ['yellow river', 'n.', '黄河'],
  ['yangtze river', 'n.', '长江'],
  ['zhuge liang', 'n.', '诸葛亮（三国时期著名谋士）'],
  ['ma liang', 'n.', '马良（《神笔马良》主角）'],
  ['yu gong', 'n.', '愚公（《愚公移山》主角）'],
  ['hou yi', 'n.', '后羿（中国神话射日英雄）'],
  ['sima guang', 'n.', '司马光（砸缸救友的历史人物）'],
  ['cao chong', 'n.', '曹冲（曹冲称象的主角）'],
  ['kong rong', 'n.', '孔融（孔融让梨的主角）'],
  ['hua mulan', 'n.', '花木兰'],
  ['ne zha', 'n.', '哪吒'],
  ['sun wukong', 'n.', '孙悟空'],
  ['captain whiskers', 'n.', '胡须船长'],
  ['mad hatter', 'n.', '疯帽匠'],
  ['white rabbit', 'n.', '白兔先生'],
  ['wooden cabin', 'n.', '小木屋'],
  ['wooden door', 'n.', '木门'],
  ['big deal', 'n.', '大事；了不起的事'],
  ['big hug', 'n.', '大大的拥抱'],
  ['snack time', 'n.', '零食时间'],
  ['bedtime story', 'n.', '睡前故事'],
];

const PHRASE_MAP = new Map<string, DictEntry>();
for (const [phrase, pos, meaningZh, exampleEn, exampleZh] of RAW_PHRASES) {
  const key = normalizePhraseKey(phrase);
  if (!PHRASE_MAP.has(key)) {
    PHRASE_MAP.set(key, {
      word: phrase,
      phonetic: '',
      pos,
      meaningZh,
      exampleEn: exampleEn || '',
      exampleZh: exampleZh || '',
    });
  }
}

export const ALL_CURATED_PHRASES: string[] = Array.from(PHRASE_MAP.values()).map((e) => e.word);

export function hasExactCuratedPhrase(raw: string): boolean {
  const key = normalizePhraseKey(raw);
  return key.length > 0 && PHRASE_MAP.has(key);
}

export function normalizePhraseKey(raw: string): string {
  return raw
    .trim()
    .replace(/’/g, "'")
    .replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, '')
    .replace(/'(?=\s|$)/g, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function phraseAudioSlug(phrase: string): string {
  return normalizePhraseKey(phrase)
    .replace(/'/g, '')
    .replace(/[^a-z0-9-]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

const POSSESSIVE_PRONOUNS = new Set(['my', 'your', 'his', 'her', 'its', 'our', 'their']);

function splitPhraseTokens(raw: string): string[] {
  const normalized = raw.replace(/’/g, "'");
  return normalized.match(/[A-Za-z]+(?:['-][A-Za-z]+)*/g) || [];
}

function buildWordBreakdown(tokens: string[]): WordBreakdownItem[] {
  return tokens.map((raw) => {
    const res = lookupWord(raw);
    return {
      raw,
      cleaned: res.query || cleanWordToken(raw),
      entry: res.entry,
      matchedLemma: res.matchedLemma,
    };
  });
}

function shortGloss(meaningZh: string): string {
  // Take first clause before ； or （ to form a crisp compositional gloss
  const primary = meaningZh.split(/[；;]/)[0].trim();
  const withoutParen = primary.replace(/（[^）]*）/g, '').replace(/\([^)]*\)/g, '').trim();
  return withoutParen || primary;
}

function findPhraseMatch(tokens: string[]): { entry: DictEntry; key: string; matchType: 'exact' | 'lemmatized' } | null {
  const lowered = tokens.map((t) => t.replace(/’/g, "'").toLowerCase());
  const exactKey = lowered.join(' ');
  const exactHit = PHRASE_MAP.get(exactKey);
  if (exactHit) {
    return { entry: exactHit, key: exactKey, matchType: 'exact' };
  }

  // Generate candidate lemmatized variants
  const lemmas = tokens.map((t) => {
    const hit = lookupWord(t);
    return (hit.entry?.word || hit.normalized || t).toLowerCase();
  });

  const candidateKeys: string[] = [];
  // 1. All words lemmatized (e.g. "wakes up" -> "wake up", "stepping stones" -> "stepping stone")
  candidateKeys.push(lemmas.join(' '));
  // 2. First word lemmatized only (e.g. "turned into" -> "turn into", "looks like" -> "look like", "brushed teeth" -> "brush teeth")
  if (lemmas[0] !== lowered[0]) {
    candidateKeys.push([lemmas[0], ...lowered.slice(1)].join(' '));
  }
  // 3. Last word lemmatized only (e.g. "bamboo baskets" -> "bamboo basket", "ice creams" -> "ice cream")
  if (lemmas[lemmas.length - 1] !== lowered[lowered.length - 1]) {
    candidateKeys.push([...lowered.slice(0, -1), lemmas[lemmas.length - 1]].join(' '));
  }
  // 4. Normalize possessive pronoun inside verb phrase:
  //    "brush my teeth" -> "brush teeth" or "do his best" -> "do one's best"
  const withoutPossLower = lowered.filter((w) => !POSSESSIVE_PRONOUNS.has(w));
  const withoutPossLemma = lemmas.filter((w) => !POSSESSIVE_PRONOUNS.has(w));
  if (withoutPossLower.length >= 2 && withoutPossLower.length < lowered.length) {
    candidateKeys.push(withoutPossLower.join(' '));
    candidateKeys.push(withoutPossLemma.join(' '));
    candidateKeys.push([lemmas[0], ...withoutPossLower.slice(1)].join(' '));
  }
  const withOnesLower = lowered.map((w) => (POSSESSIVE_PRONOUNS.has(w) ? "one's" : w));
  const withOnesLemma = lemmas.map((w) => (POSSESSIVE_PRONOUNS.has(w) ? "one's" : w));
  if (withOnesLower.includes("one's")) {
    candidateKeys.push(withOnesLower.join(' '));
    candidateKeys.push(withOnesLemma.join(' '));
    candidateKeys.push([lemmas[0], ...withOnesLower.slice(1)].join(' '));
  }

  // 5. Normalize "be" verb forms (am/is/are/was/were -> be) at start of phrase
  if (['am', 'is', 'are', 'was', 'were'].includes(lowered[0])) {
    candidateKeys.push(['be', ...lowered.slice(1)].join(' '));
    candidateKeys.push(['be', ...lemmas.slice(1)].join(' '));
  }

  for (const key of Array.from(new Set(candidateKeys))) {
    const hit = PHRASE_MAP.get(key);
    if (hit) {
      return { entry: hit, key, matchType: 'lemmatized' };
    }
  }

  return null;
}

const CORRELATIVE_PATTERNS: Array<{
  first: string[];
  second: string[];
  entry: DictEntry;
}> = [
  {
    first: ['not', 'only'],
    second: ['but', 'also'],
    entry: {
      word: 'not only ... but also',
      phonetic: '',
      pos: 'conj.',
      meaningZh: '不仅……而且……',
      exampleEn: 'She is not only kind, but also brave.',
      exampleZh: '她不仅善良，而且勇敢。',
    },
  },
  {
    first: ['either'],
    second: ['or'],
    entry: {
      word: 'either ... or',
      phonetic: '',
      pos: 'conj.',
      meaningZh: '要么……要么……；或者……或者……',
      exampleEn: 'You can pick either red or blue.',
      exampleZh: '你可以选红色或者蓝色。',
    },
  },
  {
    first: ['neither'],
    second: ['nor'],
    entry: {
      word: 'neither ... nor',
      phonetic: '',
      pos: 'conj.',
      meaningZh: '既不……也不……',
      exampleEn: 'He likes neither rain nor snow.',
      exampleZh: '他既不喜欢下雨，也不喜欢下雪。',
    },
  },
  {
    first: ['both'],
    second: ['and'],
    entry: {
      word: 'both ... and',
      phonetic: '',
      pos: 'conj.',
      meaningZh: '……和……都；既……又……',
      exampleEn: 'Both Lily and Tom love reading.',
      exampleZh: '莉莉和汤姆都喜欢阅读。',
    },
  },
  {
    first: ['too'],
    second: ['to'],
    entry: {
      word: 'too ... to',
      phonetic: '',
      pos: 'conj.',
      meaningZh: '太……以至于不能……',
      exampleEn: 'The box is too heavy to lift.',
      exampleZh: '这个箱子太重了，提不起来。',
    },
  },
  {
    first: ['so'],
    second: ['that'],
    entry: {
      word: 'so ... that',
      phonetic: '',
      pos: 'conj.',
      meaningZh: '如此……以至于……',
      exampleEn: 'He ran so fast that nobody caught him.',
      exampleZh: '他跑得如此之快，没人追得上他。',
    },
  },
  {
    first: ['from'],
    second: ['to'],
    entry: {
      word: 'from ... to',
      phonetic: '',
      pos: 'prep.',
      meaningZh: '从……到……',
      exampleEn: 'We read from morning to night.',
      exampleZh: '我们从早读到晚。',
    },
  },
  {
    first: ['between'],
    second: ['and'],
    entry: {
      word: 'between ... and',
      phonetic: '',
      pos: 'prep.',
      meaningZh: '在……和……之间',
      exampleEn: 'Sit between Mom and Dad.',
      exampleZh: '坐在爸爸和妈妈中间。',
    },
  },
];

function findSubsequenceIndex(arr: string[], seq: string[], fromIndex: number): number {
  for (let i = fromIndex; i <= arr.length - seq.length; i += 1) {
    let ok = true;
    for (let j = 0; j < seq.length; j += 1) {
      if (arr[i + j] !== seq[j]) {
        ok = false;
        break;
      }
    }
    if (ok) return i;
  }
  return -1;
}

function findEmbeddedPhrases(tokens: string[]): DictEntry[] {
  const found: DictEntry[] = [];
  const seen = new Set<string>();
  const maxLen = Math.min(4, tokens.length - 1);
  // Prefer longer embedded phrases first
  for (let len = maxLen; len >= 2; len -= 1) {
    for (let start = 0; start + len <= tokens.length; start += 1) {
      const slice = tokens.slice(start, start + len);
      const match = findPhraseMatch(slice);
      if (match && !seen.has(match.key)) {
        seen.add(match.key);
        found.push(match.entry);
      }
    }
  }

  // Also detect split correlative conjunctions (e.g. "either red or blue", "not only fast but also strong")
  const lowered = tokens.map((t) => t.replace(/’/g, "'").toLowerCase());
  for (const pattern of CORRELATIVE_PATTERNS) {
    const firstIdx = findSubsequenceIndex(lowered, pattern.first, 0);
    if (firstIdx < 0) continue;
    const secondStart = firstIdx + pattern.first.length + 1; // require at least 1 word between the two parts
    const secondIdx = findSubsequenceIndex(lowered, pattern.second, secondStart);
    if (secondIdx >= 0 && !seen.has(pattern.entry.word)) {
      seen.add(pattern.entry.word);
      found.push(pattern.entry);
    }
  }

  return found;
}

/**
 * Look up a single word OR a multi-word phrase/conjunction/collocation selected by the user.
 * - Single plain word: delegates to lookupWord()
 * - Single hyphenated compound word (e.g. "hide-and-seek", "self-driving"): exact dict -> phrase dict -> compound breakdown
 * - Multi-word: exact phrase dict -> lemmatized phrase dict -> compositional word-by-word gloss + embedded phrase hints
 */
export function lookupPhrase(rawSelection: string): LookupResult {
  const trimmed = rawSelection.trim();
  if (trimmed.includes('...')) {
    const corrHit = CORRELATIVE_PATTERNS.find(
      (p) => p.entry.word.toLowerCase() === trimmed.toLowerCase()
    );
    if (corrHit) {
      return {
        query: corrHit.entry.word,
        normalized: corrHit.entry.word.toLowerCase(),
        entry: corrHit.entry,
        isPhrase: true,
        matchedPhraseKey: corrHit.entry.word.toLowerCase(),
        phraseMatchType: 'exact',
      };
    }
  }

  const tokens = splitPhraseTokens(rawSelection);
  if (tokens.length === 0) {
    return { query: rawSelection.trim(), normalized: '', entry: null };
  }

  if (tokens.length === 1) {
    const single = tokens[0];
    const singleRes = lookupWord(single);
    if (!single.includes('-') || (singleRes.entry && !singleRes.matchedLemma)) {
      return singleRes;
    }

    // Hyphenated compound word not directly in single-word dict (e.g. hide-and-seek, self-driving, sky-blue)
    const parts = single.split('-').filter(Boolean);
    if (parts.length >= 2) {
      const normalized = normalizePhraseKey(single);
      const wordBreakdown = buildWordBreakdown(parts);
      const phraseHit = findPhraseMatch(parts);
      if (phraseHit) {
        return {
          query: single,
          normalized,
          matchedLemma: phraseHit.entry.word,
          entry: phraseHit.entry,
          isPhrase: true,
          matchedPhraseKey: phraseHit.key,
          phraseMatchType: phraseHit.matchType,
          wordBreakdown,
        };
      }

      const knownGlosses = wordBreakdown
        .filter((item) => item.entry)
        .map((item) => shortGloss(item.entry!.meaningZh));
      if (knownGlosses.length >= 2) {
        return {
          query: single,
          normalized,
          entry: {
            word: single,
            phonetic: '',
            pos: '复合词',
            meaningZh: knownGlosses.join(' · '),
            exampleEn: '',
            exampleZh: '',
          },
          isPhrase: true,
          phraseMatchType: 'compositional',
          wordBreakdown,
        };
      }
    }

    return singleRes;
  }

  const displayQuery = tokens.join(' ');
  const normalized = normalizePhraseKey(displayQuery);
  const wordBreakdown = buildWordBreakdown(tokens);

  const phraseHit = findPhraseMatch(tokens);
  if (phraseHit) {
    return {
      query: displayQuery,
      normalized,
      matchedLemma: phraseHit.matchType === 'lemmatized' ? phraseHit.entry.word : undefined,
      entry: phraseHit.entry,
      isPhrase: true,
      matchedPhraseKey: phraseHit.key,
      phraseMatchType: phraseHit.matchType,
      wordBreakdown,
    };
  }

  // Arbitrary multi-word selection: find any embedded curated phrases + compose readable word-by-word gloss
  const embeddedPhrases = findEmbeddedPhrases(tokens);
  const knownGlosses = wordBreakdown
    .filter((item) => item.entry)
    .map((item) => shortGloss(item.entry!.meaningZh));

  const compositionalEntry: DictEntry | null =
    knownGlosses.length > 0
      ? {
          word: displayQuery,
          phonetic: '',
          pos: '组合词/片段',
          meaningZh: knownGlosses.join(' · '),
          exampleEn: '',
          exampleZh: '',
        }
      : null;

  return {
    query: displayQuery,
    normalized,
    entry: compositionalEntry,
    isPhrase: true,
    phraseMatchType: 'compositional',
    wordBreakdown,
    embeddedPhrases: embeddedPhrases.length > 0 ? embeddedPhrases : undefined,
  };
}

export function getPhraseDictionaryCount(): number {
  return PHRASE_MAP.size;
}
