import type { DictEntry, LookupResult } from '../types/models';
import { EXTRA_DICT_ENTRIES } from './dictionaryExtra';
import { SPOKEN_DICT_ENTRIES } from './dictionarySpoken';
import { V4_DICT_ENTRIES } from './dictionaryV4';

// Built-in offline elementary English-Chinese dictionary (Grades 1-6 core + all built-in story vocabulary)
const RAW_ENTRIES: Array<[string, string, string, string, string, string]> = [
  // A
  ['a', '/ə/', 'art.', '一个；一（用于辅音音素前）', 'I see a cute panda.', '我看见一只可爱的熊猫。'],
  ['about', '/əˈbaʊt/', 'prep.', '关于；大约', 'This story is about a brave boy.', '这个故事是关于一个勇敢男孩的。'],
  ['above', '/əˈbʌv/', 'prep.', '在……上方', 'The kite flies above the pond.', '风筝在池塘上方飞翔。'],
  ['across', '/əˈkrɒs/', 'prep.', '穿过；横过', 'We walk across the bamboo bridge.', '我们走过竹桥。'],
  ['adventure', '/ədˈventʃə(r)/', 'n.', '冒险；奇遇', 'Reading is a wonderful adventure.', '阅读是一场美妙的冒险。'],
  ['after', '/ˈɑːftə(r)/', 'prep.', '在……之后', 'After lunch, we play in the park.', '午饭后，我们在公园里玩。'],
  ['afternoon', '/ˌɑːftəˈnuːn/', 'n.', '下午', 'Good afternoon, teacher!', '下午好，老师！'],
  ['against', '/əˈɡenst/', 'prep.', '反对；逆着；靠着', 'Do not fight against nature.', '不要与自然对抗。'],
  ['air', '/eə(r)/', 'n.', '空气', 'The morning air is fresh.', '清晨的空气很清新。'],
  ['all', '/ɔːl/', 'det.', '全部；所有', 'All the children are happy.', '所有的孩子都很开心。'],
  ['along', '/əˈlɒŋ/', 'prep.', '沿着；顺着', 'We walk along the riverbank.', '我们沿着河岸散步。'],
  ['always', '/ˈɔːlweɪz/', 'adv.', '总是；一直', 'She always reads before bed.', '她睡前总是看书。'],
  ['am', '/æm/', 'v.', '是（be 动词第一人称单数）', 'I am a primary school student.', '我是一名小学生。'],
  ['an', '/æn/', 'art.', '一个；一（用于元音音素前）', 'He eats an orange every day.', '他每天吃一个橙子。'],
  ['ancient', '/ˈeɪnʃənt/', 'adj.', '古老的；古代的', 'Chengdu has many ancient stories.', '成都有许多古老的故事。'],
  ['and', '/ænd/', 'conj.', '和；并且', 'Lily and Tom go to the park.', '莉莉和汤姆去公园。'],
  ['animal', '/ˈænɪml/', 'n.', '动物', 'The panda is a friendly animal.', '熊猫是一种友好的动物。'],
  ['appear', '/əˈpɪə(r)/', 'v.', '出现；显现', 'A rainbow appeared after the rain.', '雨后出现了一道彩虹。'],
  ['apple', '/ˈæpl/', 'n.', '苹果', 'This red apple is very sweet.', '这个红苹果非常甜。'],
  ['are', '/ɑː(r)/', 'v.', '是（be 动词复数/第二人称）', 'You are a good reader!', '你是个很棒的读者！'],
  ['aroma', '/əˈrəʊmə/', 'n.', '芳香；香味', 'The warm tea has a lovely aroma.', '热茶散发着迷人的清香。'],
  ['around', '/əˈraʊnd/', 'prep.', '围绕；在……周围', 'Water flows around the stones.', '水流绕过石头。'],
  ['arrive', '/əˈraɪv/', 'v.', '到达；来临', 'Summer rain arrived in the valley.', '夏日的雨水降临山谷。'],
  ['at', '/æt/', 'prep.', '在（某处/某时）', 'Look at the bright stars!', '看那些明亮的星星！'],
  ['autumn', '/ˈɔːtəm/', 'n.', '秋天', 'Leaves turn gold in autumn.', '秋天树叶变成金黄色。'],

  // B
  ['back', '/bæk/', 'adv.', '回来；向后', 'Come back before dinner.', '晚饭前回来。'],
  ['bamboo', '/ˌbæmˈbuː/', 'n.', '竹子', 'Pandas love fresh green bamboo.', '熊猫喜欢新鲜的绿竹子。'],
  ['basket', '/ˈbɑːskɪt/', 'n.', '篮子；筐', 'Mom carries a picnic basket.', '妈妈提着一个野餐篮。'],
  ['be', '/biː/', 'v.', '是；成为；存在', 'Be kind to every animal.', '善待每一种动物。'],
  ['beautiful', '/ˈbjuːtɪfl/', 'adj.', '美丽的；漂亮的', 'What a beautiful garden!', '多么美丽的花园呀！'],
  ['become', '/bɪˈkʌm/', 'v.', '变成；成为', 'The paper became wet in water.', '纸在水里变湿了。'],
  ['bed', '/bed/', 'n.', '床', 'It is time to go to bed.', '该睡觉了。'],
  ['before', '/bɪˈfɔː(r)/', 'prep./conj.', '在……之前', 'Wash your hands before lunch.', '午饭前先洗手。'],
  ['begin', '/bɪˈɡɪn/', 'v.', '开始', 'Let us begin our English story.', '让我们开始读英文故事吧。'],
  ['behind', '/bɪˈhaɪnd/', 'prep.', '在……后面', 'The sun goes down behind the hills.', '太阳落到山丘后面了。'],
  ['beside', '/bɪˈsaɪd/', 'prep.', '在……旁边', 'A frog sat beside the puddle.', '一只青蛙坐在水洼旁边。'],
  ['between', '/bɪˈtwiːn/', 'prep.', '在……之间', 'Water flows between the baskets.', '水从竹筐之间流过。'],
  ['big', '/bɪɡ/', 'adj.', '大的', 'They go to a big green park.', '他们去一个绿色大公园。'],
  ['bird', '/bɜːd/', 'n.', '鸟', 'A small red bird sings in the tree.', '一只小红鸟在树上唱歌。'],
  ['blanket', '/ˈblæŋkɪt/', 'n.', '毯子；毛毯', 'They sit on a yellow blanket.', '他们坐在黄色野餐毯上。'],
  ['block', '/blɒk/', 'v.', '阻挡；堵塞', 'Do not block the rushing river.', '不要强行堵住奔涌的河水。'],
  ['blow', '/bləʊ/', 'v.', '吹；刮风', 'A gentle breeze blew across the yard.', '一阵微风吹过院子。'],
  ['blue', '/bluː/', 'adj.', '蓝色的', 'The sky is clear and blue.', '天空晴朗湛蓝。'],
  ['boat', '/bəʊt/', 'n.', '小船', 'Mia folded a white paper boat.', '米娅折了一只白色的纸船。'],
  ['book', '/bʊk/', 'n.', '书；绘本', 'I read an English book every night.', '我每晚读一本英文书。'],
  ['both', '/bəʊθ/', 'det.', '两者；双方的', 'Hold the cup with both hands.', '用双手端好杯子。'],
  ['boy', '/bɔɪ/', 'n.', '男孩', 'The boy likes drawing bridges.', '这个男孩喜欢画桥。'],
  ['brave', '/breɪv/', 'adj.', '勇敢的', 'You are a brave little captain!', '你是一位勇敢的小船长！'],
  ['breakfast', '/ˈbrekfəst/', 'n.', '早餐', 'It is time for breakfast!', '该吃早餐啦！'],
  ['breeze', '/briːz/', 'n.', '微风', 'A cool breeze moves the leaves.', '一阵凉爽的微风吹动树叶。'],
  ['bridge', '/brɪdʒ/', 'n.', '桥', 'They built a strong bamboo bridge.', '他们建了一座结实的竹桥。'],
  ['bright', '/braɪt/', 'adj.', '明亮的；灿烂的', 'The morning sun is very bright.', '早晨的阳光非常明亮。'],
  ['bring', '/brɪŋ/', 'v.', '带来', 'Please bring your sketchbook.', '请带上你的素描本。'],
  ['brother', '/ˈbrʌðə(r)/', 'n.', '哥哥；弟弟', 'Tom is Lily\'s little brother.', '汤姆是莉莉的弟弟。'],
  ['brown', '/braʊn/', 'adj.', '棕色的；褐色的', 'A tiny brown squirrel hops by.', '一只棕色小松鼠跳了过来。'],
  ['build', '/bɪld/', 'v.', '建造；搭建', 'Let us build a bridge together.', '我们一起造一座桥吧。'],
  ['but', '/bʌt/', 'conj.', '但是；然而', 'It is small, but very strong.', '它虽小，但非常结实。'],
  ['by', '/baɪ/', 'prep.', '在……旁边；通过', 'Momo plays by the clear stream.', '莫莫在清澈的小溪旁玩耍。'],

  // C
  ['can', '/kæn/', 'modal v.', '能够；可以', 'Every small thing can start an adventure.', '每件小事都能开启一段冒险。'],
  ['captain', '/ˈkæptɪn/', 'n.', '船长；队长', 'Where are you going, little captain?', '小船长，你要去哪里呀？'],
  ['careful', '/ˈkeəfl/', 'adj.', '仔细的；小心的', 'Lin drew a careful sketch.', '林画了一张仔细的草图。'],
  ['carefully', '/ˈkeəfəli/', 'adv.', '小心地；认真地', 'She placed the boat carefully.', '她小心地放好小船。'],
  ['carry', '/ˈkæri/', 'v.', '携带；托起；运送', 'The wind carries the kite high.', '风把风筝托得高高的。'],
  ['cat', '/kæt/', 'n.', '猫', 'The cat sleeps in the sun.', '小猫在阳光下打盹。'],
  ['cheer', '/tʃɪə(r)/', 'v.', '欢呼；喝彩', 'Everyone cheered for the young inventor.', '大家为这位小发明家欢呼。'],
  ['chengdu', '/ˈtʃeŋduː/', 'n.', '成都（中国四川城市，大熊猫故乡）', 'Momo lives in a bamboo forest in Chengdu.', '莫莫住在成都的一片竹林里。'],
  ['child', '/tʃaɪld/', 'n.', '儿童；孩子（复数 children）', 'The children fly a colorful kite.', '孩子们在放一只彩色的风筝。'],
  ['clean', '/kliːn/', 'adj./v.', '干净的；打扫', 'The water is clean and cool.', '河水干净又清凉。'],
  ['clear', '/klɪə(r)/', 'adj.', '清澈的；晴朗的', 'Look at the clear stream.', '看那条清澈的小溪。'],
  ['clever', '/ˈklevə(r)/', 'adj.', '聪明的；巧思的', 'Ancient engineers were very clever.', '古代工程师非常聪明。'],
  ['climb', '/klaɪm/', 'v.', '攀爬；爬上', 'Pandas like to climb rocks and trees.', '熊猫喜欢爬石头和爬树。'],
  ['close', '/kləʊz/', 'v.', '合上；闭上', 'Mia closed her eyes and dreamed.', '米娅闭上眼睛做起了美梦。'],
  ['cloud', '/klaʊd/', 'n.', '云朵', 'Silver clouds float in the sky.', '银白色的云朵在天空飘浮。'],
  ['cold', '/kəʊld/', 'adj.', '冷的；冰凉的', 'Tom drinks cold milk.', '汤姆喝着冰牛奶。'],
  ['collect', '/kəˈlekt/', 'v.', '收集；采集', 'He collected strong bamboo poles.', '他收集了结实的竹竿。'],
  ['color', '/ˈkʌlə(r)/', 'n.', '颜色', 'What color is your kite?', '你的风筝是什么颜色的？'],
  ['colorful', '/ˈkʌləfl/', 'adj.', '色彩缤纷的；五颜六色的', 'They fly a colorful kite.', '他们放飞一只五颜六色的风筝。'],
  ['come', '/kʌm/', 'v.', '来；来到', 'Spring will come soon.', '春天很快就要来了。'],
  ['cool', '/kuːl/', 'adj.', '凉爽的；酷的', 'The evening breeze feels cool.', '傍晚的微风感觉很凉爽。'],
  ['could', '/kʊd/', 'modal v.', '能够（can 的过去式）', 'Children could safely walk to school.', '孩子们可以安全地走去上学了。'],
  ['courtyard', '/ˈkɔːtjɑːd/', 'n.', '院子；庭院', 'A puddle appeared in the courtyard.', '院子里出现了一个小水洼。'],
  ['croak', '/krəʊk/', 'v.', '（青蛙）呱呱叫', 'The green frog croaked softly.', '绿青蛙轻声呱呱叫起来。'],
  ['cup', '/kʌp/', 'n.', '杯子', 'Grandpa pours a warm cup of tea.', '爷爷倒了一杯热茶。'],
  ['curious', '/ˈkjʊəriəs/', 'adj.', '好奇的', 'A curious frog hopped closer.', '一只好奇的青蛙跳近了。'],
  ['curved', '/kɜːvd/', 'adj.', '弯曲的；拱形的', 'They built a curved wooden walkway.', '他们搭起了一座拱形人行桥。'],
  ['cute', '/kjuːt/', 'adj.', '可爱的', 'Momo is a cute baby panda.', '莫莫是一只可爱的熊猫宝宝。'],

  // D
  ['dad', '/dæd/', 'n.', '爸爸', 'Dad opens the picnic basket.', '爸爸打开了野餐篮。'],
  ['dance', '/dɑːns/', 'v.', '跳舞；舞动', 'Stars danced on the quiet water.', '星光在平静的水面上舞动。'],
  ['day', '/deɪ/', 'n.', '一天；白天', 'Have a happy day!', '祝你拥有开心的一天！'],
  ['delicious', '/dɪˈlɪʃəs/', 'adj.', '美味的', 'The sandwiches are delicious.', '三明治很美味。'],
  ['disappear', '/ˌdɪsəˈpɪə(r)/', 'v.', '消失；不见', 'The stones disappeared underwater.', '石头消失在了水面下。'],
  ['divide', '/dɪˈvaɪd/', 'v.', '分隔；分开', 'A fast river divided two villages.', '一条湍急的河流隔开了两个村庄。'],
  ['do', '/duː/', 'v.', '做；助动词', 'Do you like picture books?', '你喜欢绘本吗？'],
  ['dog', '/dɒɡ/', 'n.', '狗', 'The dog runs on the grass.', '小狗在草地上奔跑。'],
  ['down', '/daʊn/', 'adv./prep.', '向下；落下', 'The sun goes down in the evening.', '傍晚太阳落山了。'],
  ['draw', '/drɔː/', 'v.', '画画；绘制', 'Lin drew a careful bridge sketch.', '林画了一张精细的桥梁草图。'],
  ['dream', '/driːm/', 'v./n.', '做梦；梦想', 'She dreamed of sailing in the sky.', '她梦见在天空中航行。'],
  ['drink', '/drɪŋk/', 'v.', '喝', 'Drink plenty of clean water.', '多喝干净的水。'],
  ['dry', '/draɪ/', 'v./adj.', '晾干；干燥的', 'Put the paper boat here to dry.', '把纸船放在这里晾干。'],

  // E
  ['early', '/ˈɜːli/', 'adv./adj.', '早地；早的', 'Grandpa wakes up early.', '爷爷起得很早。'],
  ['eat', '/iːt/', 'v.', '吃', 'Momo eats fresh bamboo leaves.', '莫莫吃新鲜的竹叶。'],
  ['engineer', '/ˌendʒɪˈnɪə(r)/', 'n.', '工程师', 'Clever engineers designed the dam.', '聪明的工程师设计了水坝。'],
  ['english', '/ˈɪŋɡlɪʃ/', 'n.', '英语', 'Reading English stories is fun!', '读英文故事真有趣！'],
  ['evening', '/ˈiːvnɪŋ/', 'n.', '傍晚；晚上', 'After the evening rain, the air is cool.', '傍晚雨后，空气很凉爽。'],
  ['every', '/ˈevri/', 'det.', '每一个；每个', 'Read a little every morning.', '每天早晨读一点书。'],
  ['everyone', '/ˈevriwʌn/', 'pron.', '每个人；大家', 'Everyone cheered happily!', '大家都开心地欢呼起来！'],
  ['eye', '/aɪ/', 'n.', '眼睛', 'Close your eyes and listen.', '闭上眼睛仔细听。'],

  // F
  ['family', '/ˈfæməli/', 'n.', '家庭；家人', 'I love picnics with my family.', '我喜欢和家人一起野餐。'],
  ['fast', '/fɑːst/', 'adj./adv.', '快速的；湍急的', 'The fast river runs down the valley.', '湍急的河流流过山谷。'],
  ['feel', '/fiːl/', 'v.', '感觉；觉得', 'I feel proud and happy.', '我感到自豪又开心。'],
  ['fight', '/faɪt/', 'v.', '对抗；打架', 'Work with nature instead of fighting it.', '顺应自然，而不是对抗自然。'],
  ['fill', '/fɪl/', 'v.', '装满；填满', 'The baskets are filled with pebbles.', '竹筐里装满了鹅卵石。'],
  ['find', '/faɪnd/', 'v.', '找到；发现', 'Can you find the red bird?', '你能找到那只小红鸟吗？'],
  ['flexible', '/ˈfleksəbl/', 'adj.', '柔韧的；灵活的', 'Bamboo is strong and flexible.', '竹子既结实又有韧性。'],
  ['flow', '/fləʊ/', 'v.', '流动', 'Water flowed smoothly between the stones.', '河水顺畅地从石缝间流过。'],
  ['flower', '/ˈflaʊə(r)/', 'n.', '花朵', 'Yellow flowers bloom in spring.', '春天黄花盛开。'],
  ['fly', '/flaɪ/', 'v.', '飞；放飞（风筝）', 'A little bird flies near the tree.', '一只小鸟在树旁飞翔。'],
  ['fold', '/fəʊld/', 'v.', '折叠', 'Mia folded a white paper boat.', '米娅折了一只白纸船。'],
  ['food', '/fuːd/', 'n.', '食物', 'The basket is full of yummy food.', '篮子里装满了美味的食物。'],
  ['for', '/fɔː(r)/', 'prep.', '为了；给', 'It is time for breakfast!', '吃早餐的时间到了！'],
  ['forest', '/ˈfɒrɪst/', 'n.', '森林', 'Good night, quiet bamboo forest!', '晚安，宁静的竹林！'],
  ['forward', '/ˈfɔːwəd/', 'adv.', '向前', 'The breeze pushed the boat forward.', '微风推着小船向前飘去。'],
  ['frame', '/freɪm/', 'n.', '框架；结构', 'They tied the sturdy bamboo frames.', '他们绑好了坚固的竹架。'],
  ['fresh', '/freʃ/', 'adj.', '新鲜的；清新的', 'Pandas love fresh green leaves.', '熊猫喜欢新鲜的绿叶。'],
  ['friend', '/frend/', 'n.', '朋友', 'Let us play with our friends.', '让我们和朋友们一起玩。'],
  ['friendly', '/ˈfrendli/', 'adj.', '友好的', 'The little squirrel is very friendly.', '这只小松鼠非常友好。'],
  ['frog', '/frɒɡ/', 'n.', '青蛙', 'A curious frog jumped by the puddle.', '一只好奇的青蛙跳到水洼边。'],
  ['from', '/frɒm/', 'prep.', '来自；从……', 'Tea leaves come from green hills.', '茶叶来自青山之上。'],
  ['full', '/fʊl/', 'adj.', '满的；充满的', 'The basket is full of sweet fruit.', '篮子里装满了甜美的水果。'],
  ['fun', '/fʌn/', 'n./adj.', '乐趣；有趣的', 'Learning English is great fun.', '学英语非常有意思。'],

  // G
  ['garden', '/ˈɡɑːdn/', 'n.', '花园；园子', 'A breeze blew across the garden.', '一阵微风吹过花园。'],
  ['gather', '/ˈɡæðə(r)/', 'v.', '聚集；收集', 'Neighbors gathered along the riverbank.', '邻居们聚集在河岸边。'],
  ['gentle', '/ˈdʒentl/', 'adj.', '轻柔的；温和的', 'A gentle breeze moved the boat.', '一阵轻柔的微风吹动了小船。'],
  ['gently', '/ˈdʒentli/', 'adv.', '轻轻地；温柔地', 'She lifted the boat gently.', '她轻轻地托起了小船。'],
  ['girl', '/ɡɜːl/', 'n.', '女孩', 'The girl likes stargazing.', '这个女孩喜欢看星星。'],
  ['give', '/ɡɪv/', 'v.', '给；赠送', 'Grandpa gives me a warm cup.', '爷爷递给我一杯热茶。'],
  ['go', '/ɡəʊ/', 'v.', '去；走', 'Let us go to the park!', '我们去公园吧！'],
  ['gold', '/ɡəʊld/', 'n./adj.', '金色；黄金', 'The sunlight shines like gold.', '阳光像金子一样闪耀。'],
  ['golden', '/ˈɡəʊldən/', 'adj.', '金色的', 'She painted golden stars on the boat.', '她在小船上画了金色的星星。'],
  ['good', '/ɡʊd/', 'adj.', '好的；棒的', 'Good morning, everyone!', '大家早上好！'],
  ['grandpa', '/ˈɡrænpɑː/', 'n.', '爷爷；外公', 'Grandpa grows tea on the sunny hill.', '爷爷在向阳的山坡上种茶。'],
  ['grass', '/ɡrɑːs/', 'n.', '草地；青草', 'Momo rolls on the soft grass.', '莫莫在柔软的草地上打滚。'],
  ['great', '/ɡreɪt/', 'adj.', '伟大的；很棒的', 'What a great adventure!', '多么棒的一次冒险！'],
  ['green', '/ɡriːn/', 'adj.', '绿色的', 'Green bamboo grows tall and fast.', '绿色的竹子长得又高又快。'],
  ['grow', '/ɡrəʊ/', 'v.', '生长；种植', 'Young tea leaves grow in spring.', '嫩茶叶在春天生长。'],
  ['guide', '/ɡaɪd/', 'v./n.', '引导；向导', 'Engineers guided the river smoothly.', '工程师们顺势引导了河水。'],

  // H
  ['hand', '/hænd/', 'n.', '手', 'Hold the paper boat in your hands.', '把纸船捧在你的手里。'],
  ['happily', '/ˈhæpɪli/', 'adv.', '开心地；快乐地', 'Tom drinks milk and smiles happily.', '汤姆喝着牛奶开心地笑了。'],
  ['happy', '/ˈhæpi/', 'adj.', '开心的；幸福的', 'I love my happy home.', '我爱我幸福的家。'],
  ['harmony', '/ˈhɑːməni/', 'n.', '和谐；融洽', 'True science works in harmony with nature.', '真正的科学与自然和谐共处。'],
  ['have', '/hæv/', 'v.', '有；吃喝', 'We have a wonderful picnic.', '我们享受了一次美妙的野餐。'],
  ['he', '/hiː/', 'pron.', '他', 'He drew a bridge in his notebook.', '他在笔记本里画了一座桥。'],
  ['heavy', '/ˈhevi/', 'adj.', '重的；猛烈的（雨）', 'Heavy summer rain filled the river.', '夏季大雨让河水暴涨。'],
  ['hello', '/həˈləʊ/', 'interj.', '你好', 'Hello, little red bird!', '你好，小红鸟！'],
  ['help', '/help/', 'v./n.', '帮助', 'Neighbors came to help build the bridge.', '邻居们都来帮忙建桥。'],
  ['her', '/hɜː(r)/', 'pron.', '她的；她（宾格）', 'Mia closed her eyes.', '米娅闭上了她的眼睛。'],
  ['here', '/hɪə(r)/', 'adv.', '这里', 'Look here! The kite is flying!', '看这里！风筝飞起来了！'],
  ['high', '/haɪ/', 'adj./adv.', '高的；高高地', 'The kite flies high in the sky.', '风筝在天空中高高飞翔。'],
  ['hill', '/hɪl/', 'n.', '小山；山丘', 'The sun goes down behind the hills.', '太阳落在山丘后面。'],
  ['his', '/hɪz/', 'pron.', '他的', 'Lin opened his notebook.', '林打开了他的笔记本。'],
  ['home', '/həʊm/', 'n./adv.', '家；回家', 'It is time to walk home.', '该走路回家了。'],
  ['hop', '/hɒp/', 'v.', '单脚跳；蹦跳', 'A tiny squirrel hops onto the grass.', '一只小松鼠跳到了草地上。'],
  ['hot', '/hɒt/', 'adj.', '热的', 'Do not touch the hot kettle.', '不要碰烫水壶。'],
  ['house', '/haʊs/', 'n.', '房子', 'Our house has a small garden.', '我们的房子有一个小花园。'],
  ['how', '/haʊ/', 'adv.', '怎样；如何', 'Lin watched how water moved.', '林观察水是如何流动的。'],
  ['hungry', '/ˈhʌŋɡri/', 'adj.', '饥饿的', 'I am hungry now. Time to eat!', '我现在饿了，该吃东西了！'],

  // I
  ['i', '/aɪ/', 'pron.', '我', 'I am a little panda.', '我是一只小熊猫。'],
  ['idea', '/aɪˈdɪə/', 'n.', '主意；想法', 'Lin had a clever idea!', '林想出了一个聪明的主意！'],
  ['imagination', '/ɪˌmædʒɪˈneɪʃn/', 'n.', '想象力', 'Use your imagination when you read.', '阅读时发挥你的想象力。'],
  ['imagine', '/ɪˈmædʒɪn/', 'v.', '想象', 'Mia imagined sailing past the clouds.', '米娅想象着驶过云朵。'],
  ['in', '/ɪn/', 'prep.', '在……里面', 'Momo lives in Chengdu.', '莫莫住在成都。'],
  ['instead', '/ɪnˈsted/', 'adv.', '代替；反而', 'Use bamboo instead of blocking the stream.', '用竹筐代替强行堵截溪流。'],
  ['inventor', '/ɪnˈventə(r)/', 'n.', '发明家', 'Lin is a young inventor.', '林是一位小发明家。'],
  ['is', '/ɪz/', 'v.', '是（be 动词第三人称单数）', 'Today is Saturday.', '今天是星期六。'],
  ['it', '/ɪt/', 'pron.', '它', 'It is time for lunch.', '到午饭时间了。'],
  ['its', '/ɪts/', 'pron.', '它的', 'She painted stars on its sides.', '她在它的船身两侧画上星星。'],

  // J
  ['juicy', '/ˈdʒuːsi/', 'adj.', '多汁的', 'The sweet oranges are very juicy.', '甜橙非常多汁。'],
  ['jump', '/dʒʌmp/', 'v.', '跳；跃起', 'A frog jumped beside the puddle.', '一只青蛙跳到了水洼旁。'],

  // K
  ['keep', '/kiːp/', 'v.', '保持；保存', 'Keep reading every day!', '坚持每天阅读！'],
  ['kettle', '/ˈketl/', 'n.', '水壶', 'Warm water pours from the kettle.', '热水从水壶里倒出。'],
  ['kind', '/kaɪnd/', 'adj./n.', '善良的；种类', 'Lily is a kind sister.', '莉莉是一位善良的姐姐。'],
  ['kite', '/kaɪt/', 'n.', '风筝', 'The children fly a colorful kite.', '孩子们放飞一只彩色的风筝。'],
  ['know', '/nəʊ/', 'v.', '知道；认识', 'Now I know this new word!', '现在我认识这个新单词了！'],

  // L
  ['laugh', '/lɑːf/', 'v./n.', '大笑；欢笑', 'We roll on the grass and laugh.', '我们在草地上打滚欢笑。'],
  ['lay', '/leɪ/', 'v.', '铺设；放置（过去式 laid）', 'They laid a curved walkway.', '他们铺设了一条拱形步道。'],
  ['leaf', '/liːf/', 'n.', '树叶（复数 leaves）', 'Fresh green bamboo leaves taste great.', '新鲜的绿竹叶味道真好。'],
  ['learn', '/lɜːn/', 'v.', '学习', 'We learn English through stories.', '我们通过故事学习英语。'],
  ['let', '/let/', 'v.', '让；允许', 'Let us play together!', '让我们一起玩吧！'],
  ['lift', '/lɪft/', 'v.', '举起；轻轻托起', 'Mia lifted the boat with both hands.', '米娅用双手托起了小船。'],
  ['light', '/laɪt/', 'n./adj.', '光；轻的', 'Moonlight shines through the window.', '月光透过窗户照进来。'],
  ['like', '/laɪk/', 'v./prep.', '喜欢；像', 'I like reading before sleep.', '我喜欢睡前读书。'],
  ['lily', '/ˈlɪli/', 'n.', '莉莉（女孩名）；百合花', 'Lily shares a nut with the squirrel.', '莉莉把坚果分给小松鼠。'],
  ['lin', '/lɪn/', 'n.', '林（人名）', 'Twelve-year-old Lin loves science.', '十二岁的林热爱科学。'],
  ['listen', '/ˈlɪsn/', 'v.', '听；倾听', 'Listen to the gentle rain.', '倾听轻柔的雨声。'],
  ['little', '/ˈlɪtl/', 'adj.', '小的；年幼的', 'Momo is a little panda.', '莫莫是一只小熊猫。'],
  ['live', '/lɪv/', 'v.', '居住；生活', 'Pandas live in bamboo forests.', '熊猫生活在竹林里。'],
  ['long', '/lɒŋ/', 'adj.', '长的', 'We walked across a long bridge.', '我们走过一座长桥。'],
  ['look', '/lʊk/', 'v.', '看；看起来', 'Look! A red bird is singing.', '看！一只小红鸟在唱歌。'],
  ['love', '/lʌv/', 'v./n.', '爱；喜爱', 'I love my happy home.', '我爱我快乐的家。'],
  ['lunch', '/lʌntʃ/', 'n.', '午餐', 'After lunch, we flew our kite.', '午饭后，我们放了风筝。'],

  // M
  ['make', '/meɪk/', 'v.', '制作；使成为', 'Let us make a paper boat.', '我们来折一只纸船吧。'],
  ['many', '/ˈmeni/', 'det.', '许多的', 'There are many stars in the sky.', '天空中有许多星星。'],
  ['me', '/miː/', 'pron.', '我（宾格）', 'A small bird flies near me.', '一只小鸟飞到我身边。'],
  ['mia', '/ˈmiːə/', 'n.', '米娅（女孩名）', 'Mia painted golden stars on her boat.', '米娅在她的小船上画了金色星星。'],
  ['midnight', '/ˈmɪdnaɪt/', 'n.', '午夜；子夜', 'She dreamed of the midnight sky.', '她梦见了午夜的星空。'],
  ['milk', '/mɪlk/', 'n.', '牛奶', 'Tom drinks cold milk.', '汤姆喝冷牛奶。'],
  ['misty', '/ˈmɪsti/', 'adj.', '薄雾笼罩的；雾蒙蒙的', 'They live in a misty mountain valley.', '他们住在薄雾缭绕的山谷里。'],
  ['mom', '/mɒm/', 'n.', '妈妈', 'Mom puts a blanket under the tree.', '妈妈把毯子铺在树下。'],
  ['momo', '/ˈməʊməʊ/', 'n.', '莫莫（小熊猫的名字）', 'Good morning! My name is Momo.', '早上好！我的名字叫莫莫。'],
  ['moon', '/muːn/', 'n.', '月亮', 'The moon shines softly tonight.', '今晚的月亮柔和地照耀着。'],
  ['moonlight', '/ˈmuːnlaɪt/', 'n.', '月光', 'The boat dried under the pale moonlight.', '小船在淡淡的月光下晾干。'],
  ['morning', '/ˈmɔːnɪŋ/', 'n.', '早晨；上午', 'Good morning, little panda!', '早上好，小熊猫！'],
  ['mother', '/ˈmʌðə(r)/', 'n.', '母亲；妈妈', 'Mother smiles at the children.', '妈妈冲孩子们微笑。'],
  ['mountain', '/ˈmaʊntən/', 'n.', '山；山脉', 'Sleepy mountains rest under the stars.', '群山在星光下静静沉睡。'],
  ['move', '/muːv/', 'v.', '移动；流动', 'He watched how the water moved.', '他观察水流如何移动。'],
  ['music', '/ˈmjuːzɪk/', 'n.', '音乐', 'The stream sounds like soft music.', '小溪听起来像轻柔的音乐。'],
  ['my', '/maɪ/', 'pron.', '我的', 'My name is Momo.', '我的名字叫莫莫。'],

  // N
  ['name', '/neɪm/', 'n.', '名字', 'What is your name?', '你叫什么名字？'],
  ['nature', '/ˈneɪtʃə(r)/', 'n.', '大自然', 'We should live in harmony with nature.', '我们应当与大自然和谐相处。'],
  ['near', '/nɪə(r)/', 'prep.', '在……附近；靠近', 'The valley is near the high mountains.', '这个山谷靠近高山。'],
  ['neighbor', '/ˈneɪbə(r)/', 'n.', '邻居', 'Kind neighbors came to help.', '热心的邻居们都来帮忙。'],
  ['new', '/njuː/', 'adj.', '新的', 'The new bamboo bridge is steady.', '新建的竹桥非常稳固。'],
  ['next', '/nekst/', 'adj.', '下一个的；紧接着的', 'When the next storm came, the bridge held.', '当下一场暴风雨来临时，桥稳稳立住了。'],
  ['nice', '/naɪs/', 'adj.', '美好的；友好的', 'Have a nice weekend!', '祝你周末愉快！'],
  ['night', '/naɪt/', 'n.', '夜晚', 'Good night, bamboo forest!', '晚安，竹林！'],
  ['no', '/nəʊ/', 'adv./det.', '不；没有', 'No problem! Let us try again.', '没问题！我们再试一次。'],
  ['not', '/nɒt/', 'adv.', '不；不是', 'Do not give up easily.', '不要轻易放弃。'],
  ['notebook', '/ˈnəʊtbʊk/', 'n.', '笔记本', 'Lin drew sketches in his notebook.', '林在笔记本里画草图。'],
  ['now', '/naʊ/', 'adv.', '现在', 'I am hungry now!', '我现在饿了！'],
  ['nut', '/nʌt/', 'n.', '坚果', 'Squirrels love crunchy nuts.', '松鼠喜欢脆脆的坚果。'],

  // O
  ['observe', '/əbˈzɜːv/', 'v.', '观察；留意', 'Lin loved observing how rivers flow.', '林喜欢观察河水是如何流动的。'],
  ['of', '/ɒv/', 'prep.', '……的', 'A basket full of yummy food.', '满满一篮美味的食物。'],
  ['old', '/əʊld/', 'adj.', '老的；……岁的', 'He is twelve years old.', '他十二岁了。'],
  ['on', '/ɒn/', 'prep.', '在……上面', 'Momo rolls on the soft grass.', '莫莫在柔软的草地上打滚。'],
  ['one', '/wʌn/', 'num.', '一；一个', 'Read one story every day.', '每天读一个故事。'],
  ['onto', '/ˈɒntu/', 'prep.', '到……上面', 'A squirrel hops onto the grass.', '一只松鼠跳到草地上。'],
  ['open', '/ˈəʊpən/', 'v./adj.', '打开；开放的', 'Dad opens the picnic basket.', '爸爸打开了野餐篮。'],
  ['orange', '/ˈɒrɪndʒ/', 'n./adj.', '橙子；橙色的', 'These juicy oranges taste sweet.', '这些多汁的橙子尝起来很甜。'],
  ['our', '/ˈaʊə(r)/', 'pron.', '我们的', 'We love our family picnic.', '我们喜欢我们的家庭野餐。'],
  ['out', '/aʊt/', 'adv.', '出去；在外', 'Let us go out and play.', '我们出去玩吧。'],
  ['over', '/ˈəʊvə(r)/', 'prep.', '在……上方；越过', 'Birds fly over the green hill.', '小鸟飞过青山。'],

  // P
  ['pack', '/pæk/', 'v.', '收拾；打包', 'It is time to pack the basket.', '该收拾野餐篮了。'],
  ['paint', '/peɪnt/', 'v.', '画；涂色', 'She painted golden stars on the boat.', '她在小船上画了金星。'],
  ['pale', '/peɪl/', 'adj.', '淡淡的；浅色的', 'The boat rests under the pale moonlight.', '小船在淡淡的月光下歇息。'],
  ['panda', '/ˈpændə/', 'n.', '大熊猫', 'Momo is a cute panda in Chengdu.', '莫莫是成都一只可爱的熊猫。'],
  ['paper', '/ˈpeɪpə(r)/', 'n.', '纸；纸张', 'Fold a white paper boat.', '折一只白色的纸船。'],
  ['park', '/pɑːk/', 'n.', '公园', 'We have a sunny picnic in the park.', '我们在公园里进行晴朗的野餐。'],
  ['past', '/pɑːst/', 'prep.', '经过；越过', 'The boat sails past silver clouds.', '小船驶过银白色的云朵。'],
  ['peaceful', '/ˈpiːsfl/', 'adj.', '宁静的；和平的', 'Two peaceful villages sit by the river.', '两个宁静的村庄坐落在河畔。'],
  ['pebble', '/ˈpebl/', 'n.', '鹅卵石；小圆石', 'Fill the bamboo basket with pebbles.', '往竹筐里装满鹅卵石。'],
  ['pick', '/pɪk/', 'v.', '采摘；挑选', 'We pick tender green tea leaves.', '我们采摘嫩绿的茶叶。'],
  ['picnic', '/ˈpɪknɪk/', 'n.', '野餐', 'What a wonderful picnic!', '多么美妙的野餐呀！'],
  ['piece', '/piːs/', 'n.', '一块；一片；一颗', 'Lily shares a piece of nut.', '莉莉分了一小块坚果。'],
  ['pillar', '/ˈpɪlə(r)/', 'n.', '柱子；桥墩', 'They built solid stone pillars.', '他们筑起了坚固的石墩。'],
  ['place', '/pleɪs/', 'v./n.', '放置；地方', 'Mia placed her boat on the water.', '米娅把小船放到了水面上。'],
  ['plan', '/plæn/', 'v./n.', '计划；打算', 'He planned to weave bamboo baskets.', '他计划编织竹笼。'],
  ['play', '/pleɪ/', 'v.', '玩耍；播放', 'Let us play together!', '我们一起玩吧！'],
  ['point', '/pɔɪnt/', 'v./n.', '指向；点', 'He pointed to the flowing river.', '他指向奔流的河水。'],
  ['pole', '/pəʊl/', 'n.', '杆；长竿', 'He collected strong bamboo poles.', '他收集了结实的竹竿。'],
  ['pond', '/pɒnd/', 'n.', '池塘', 'The kite flies above the pond.', '风筝在池塘上空飞翔。'],
  ['pour', '/pɔː(r)/', 'v.', '倾泻；倾倒', 'The summer storm poured down.', '夏季暴雨倾盆而下。'],
  ['puddle', '/ˈpʌdl/', 'n.', '水洼；小水坑', 'A shiny puddle appeared after rain.', '雨后出现了一个亮晶晶的水洼。'],
  ['push', '/pʊʃ/', 'v.', '推；推动', 'The breeze pushed the boat forward.', '微风推着小船前进。'],
  ['put', '/pʊt/', 'v.', '放；摆', 'Mom puts a blanket on the grass.', '妈妈把毯子铺在草地上。'],

  // Q
  ['quiet', '/ˈkwaɪət/', 'adj.', '安静的；平静的', 'The boat floats on the quiet water.', '小船漂浮在平静的水面上。'],

  // R
  ['rain', '/reɪn/', 'n./v.', '雨；下雨', 'After the evening rain, the stars came out.', '傍晚雨后，星星出来了。'],
  ['rather', '/ˈrɑːðə(r)/', 'adv.', '宁可；而不是（rather than）', 'Work with nature rather than against it.', '顺应自然，而不是与之对抗。'],
  ['read', '/riːd/', 'v.', '阅读；朗读', 'I read English stories on my tablet.', '我在平板上读英语故事。'],
  ['real', '/rɪəl/', 'adj.', '真正的；真实的', 'Reflections of real stars danced on water.', '真实星辰的倒影在水面上舞动。'],
  ['red', '/red/', 'adj.', '红色的', 'A small red bird flies by.', '一只小红鸟飞过。'],
  ['reflection', '/rɪˈflekʃn/', 'n.', '倒影；映像', 'Look at the moon\'s reflection in the pond.', '看月亮在池塘里的倒影。'],
  ['remember', '/rɪˈmembə(r)/', 'v.', '记得；回想起', 'He remembered an ancient story.', '他想起了一个古老的故事。'],
  ['river', '/ˈrɪvə(r)/', 'n.', '河流', 'A fast river runs through the valley.', '一条湍急的河流穿过山谷。'],
  ['riverbank', '/ˈrɪvəbæŋk/', 'n.', '河岸', 'Neighbors gathered along the riverbank.', '邻居们聚在河岸边。'],
  ['rock', '/rɒk/', 'n.', '岩石；大石头', 'Momo climbs a smooth rock.', '莫莫爬上一块光滑的石头。'],
  ['roll', '/rəʊl/', 'v.', '打滚；滚动', 'Pandas love to roll on the soft grass.', '熊猫喜欢在软草地上打滚。'],
  ['run', '/rʌn/', 'v.', '跑；奔流', 'The children run happily in the park.', '孩子们在公园里开心地奔跑。'],
  ['rushing', '/ˈrʌʃɪŋ/', 'adj.', '奔涌的；湍急的', 'Rushing water flowed between the baskets.', '奔涌的河水从竹笼间流过。'],

  // S
  ['safe', '/seɪf/', 'adj.', '安全的', 'The new bridge is strong and safe.', '新桥既结实又安全。'],
  ['safely', '/ˈseɪfli/', 'adv.', '安全地', 'Children walk safely to school.', '孩子们安全地走去上学。'],
  ['sail', '/seɪl/', 'v./n.', '航行；船帆', 'The paper sails shine in the starlight.', '纸船帆在星光下闪闪发亮。'],
  ['sandwich', '/ˈsænwɪtʃ/', 'n.', '三明治', 'We eat soft sandwiches at the picnic.', '我们在野餐时吃松软的三明治。'],
  ['saturday', '/ˈsætədeɪ/', 'n.', '星期六', 'Today is Saturday!', '今天是星期六！'],
  ['say', '/seɪ/', 'v.', '说', 'Say hello to the little bird.', '向小鸟问好。'],
  ['school', '/skuːl/', 'n.', '学校', 'Children walk to school every morning.', '孩子们每天早晨走去上学。'],
  ['science', '/ˈsaɪəns/', 'n.', '科学', 'Science helps us solve problems.', '科学帮助我们解决问题。'],
  ['secret', '/ˈsiːkrət/', 'n.', '秘密', 'What is the secret of the paper boat?', '纸船的秘密是什么？'],
  ['see', '/siː/', 'v.', '看见', 'I can see the stars tonight.', '今晚我能看见星星。'],
  ['seed', '/siːd/', 'n.', '种子', 'A tiny seed grows into a tall tree.', '一颗小种子长成参天大树。'],
  ['shady', '/ˈʃeɪdi/', 'adj.', '阴凉的；有树荫的', 'Sit under the shady green tree.', '坐在阴凉的绿树下。'],
  ['share', '/ʃeə(r)/', 'v.', '分享', 'Lily shares a nut with the squirrel.', '莉莉和松鼠分享一颗坚果。'],
  ['she', '/ʃiː/', 'pron.', '她', 'She folded a white paper boat.', '她折了一只白色纸船。'],
  ['shine', '/ʃaɪn/', 'v.', '闪耀；照耀', 'The sun shines in the blue sky.', '太阳在蓝天中闪耀。'],
  ['shiny', '/ˈʃaɪni/', 'adj.', '闪亮的；亮晶晶的', 'A shiny puddle appeared after rain.', '雨后出现了一滩亮晶晶的水洼。'],
  ['side', '/saɪd/', 'n.', '侧面；一边', 'She painted stars on its sides.', '她在船身两侧画上了星星。'],
  ['silver', '/ˈsɪlvə(r)/', 'adj./n.', '银色的；银', 'The boat sails past silver clouds.', '小船驶过银白色的云朵。'],
  ['sing', '/sɪŋ/', 'v.', '唱歌', 'Birds sing in the morning.', '小鸟在清晨歌唱。'],
  ['sister', '/ˈsɪstə(r)/', 'n.', '姐姐；妹妹', 'Lily is a caring sister.', '莉莉是一位体贴的姐姐。'],
  ['sit', '/sɪt/', 'v.', '坐', 'Sit on the blanket and rest.', '坐在毯子上休息一下。'],
  ['sketch', '/sketʃ/', 'n./v.', '草图；素描', 'Lin drew a careful sketch.', '林画了一张仔细的草图。'],
  ['sky', '/skaɪ/', 'n.', '天空', 'Stars twinkle in the midnight sky.', '星星在午夜的天空中闪烁。'],
  ['sleep', '/sliːp/', 'v./n.', '睡觉', 'Go to sleep early tonight.', '今晚早点睡觉。'],
  ['sleepy', '/ˈsliːpi/', 'adj.', '困倦的；静谧沉睡的', 'The boat passed sleepy mountains.', '小船驶过沉睡的群山。'],
  ['small', '/smɔːl/', 'adj.', '小的', 'Every small thing can start an adventure.', '每件小事都能开启大冒险。'],
  ['smile', '/smaɪl/', 'v./n.', '微笑', 'Lin pointed to the river and smiled.', '林指着河水微笑起来。'],
  ['smooth', '/smuːð/', 'adj.', '光滑的；平顺的', 'Momo climbs a smooth rock.', '莫莫爬上一块光滑的石头。'],
  ['smoothly', '/ˈsmuːðli/', 'adv.', '顺畅地；平稳地', 'Water flowed smoothly under the bridge.', '河水从桥下顺畅流过。'],
  ['soft', '/sɒft/', 'adj.', '柔软的；轻柔的', 'Momo rolls on the soft grass.', '莫莫在柔软的草地上打滚。'],
  ['softly', '/ˈsɒftli/', 'adv.', '轻声地；柔和地', 'The frog croaked softly.', '青蛙轻声地呱呱叫。'],
  ['solid', '/ˈsɒlɪd/', 'adj.', '坚固的；结实的', 'They built solid stone pillars.', '他们修建了坚固的石墩。'],
  ['some', '/sʌm/', 'det.', '一些', 'Would you like some warm tea?', '你想喝点热茶吗？'],
  ['soon', '/suːn/', 'adv.', '很快；不久', 'Soon it was time to walk home.', '很快到了走路回家的时间。'],
  ['spring', '/sprɪŋ/', 'n.', '春天；泉水', 'Tea leaves sprout in spring.', '春天茶叶抽出新芽。'],
  ['squirrel', '/ˈskwɪrəl/', 'n.', '松鼠', 'A tiny brown squirrel hops on the grass.', '一只棕色小松鼠在草地上蹦跳。'],
  ['star', '/stɑː(r)/', 'n.', '星星', 'She painted golden stars on her boat.', '她在小船上画了金色星星。'],
  ['starry', '/ˈstɑːri/', 'adj.', '满天繁星的；星光点点的', 'What a starry paper boat!', '多么梦幻的星空纸船呀！'],
  ['start', '/stɑːt/', 'v.', '开始；开启', 'Let us start reading together.', '让我们一起开始阅读吧。'],
  ['stay', '/steɪ/', 'v.', '保持；停留', 'The bamboo bridge stayed steady.', '竹桥始终稳固如初。'],
  ['steady', '/ˈstedi/', 'adj.', '稳固的；平稳的', 'The new bridge stayed steady in the storm.', '新桥在暴风雨中稳稳矗立。'],
  ['stepping', '/ˈstepɪŋ/', 'adj.', '踏脚的（stepping stones 汀步石）', 'Stepping stones cross the shallow creek.', '汀步石横跨浅浅的小溪。'],
  ['stone', '/stəʊn/', 'n.', '石头；石块', 'Water moves smoothly around stones.', '水流平缓地绕过石头。'],
  ['storm', '/stɔːm/', 'n.', '暴风雨', 'The next storm poured down heavily.', '下一场暴风雨倾盆而下。'],
  ['story', '/ˈstɔːri/', 'n.', '故事', 'He remembered an ancient story.', '他记得一个古老的故事。'],
  ['stream', '/striːm/', 'n.', '小溪；溪流', 'A clear stream runs through the forest.', '一条清澈的小溪穿过森林。'],
  ['strong', '/strɒŋ/', 'adj.', '结实的；强壮的', 'Bamboo poles are light and strong.', '竹竿既轻巧又结实。'],
  ['sturdy', '/ˈstɜːdi/', 'adj.', '坚固耐用的', 'Neighbors tied sturdy bamboo frames.', '邻居们绑好了坚固的竹架。'],
  ['suddenly', '/ˈsʌdənli/', 'adv.', '突然；忽然', 'Suddenly, the stars danced on the water.', '突然，星光在水面上舞动起来。'],
  ['summer', '/ˈsʌmə(r)/', 'n.', '夏天', 'Heavy summer rain filled the river.', '夏日大雨涨满了河水。'],
  ['sun', '/sʌn/', 'n.', '太阳', 'The sun is bright in the blue sky.', '太阳在蓝天中明亮照耀。'],
  ['sunlight', '/ˈsʌnlaɪt/', 'n.', '阳光', 'Warm sunlight fills the room.', '温暖的阳光洒满房间。'],
  ['sunny', '/ˈsʌni/', 'adj.', '晴朗的；阳光充足的', 'Let us have a sunny picnic!', '让我们去享受晴朗的野餐吧！'],
  ['sweet', '/swiːt/', 'adj.', '甜的；可爱的', 'These red apples are very sweet.', '这些红苹果非常甜。'],

  // T
  ['take', '/teɪk/', 'v.', '拿；带；花费', 'Take a deep breath of fresh air.', '深吸一口新鲜空气。'],
  ['tall', '/tɔːl/', 'adj.', '高的', 'Momo wakes up under a tall bamboo tree.', '莫莫在一棵高高的竹子下醒来。'],
  ['taste', '/teɪst/', 'v./n.', '品尝；味道', 'Fresh tea tastes warm and sweet.', '新茶尝起来温暖又甘甜。'],
  ['tea', '/tiː/', 'n.', '茶；茶叶', 'Grandpa grows green tea on the hill.', '爷爷在山坡上种绿茶。'],
  ['teacher', '/ˈtiːtʃə(r)/', 'n.', '老师', 'Our English teacher tells great stories.', '我们的英语老师很会讲故事。'],
  ['tender', '/ˈtendə(r)/', 'adj.', '嫩的；温柔的', 'We pick tender green tea buds.', '我们采摘嫩绿的茶芽。'],
  ['than', '/ðæn/', 'conj.', '比（用于比较）', 'Work with nature rather than fighting it.', '顺应自然而非对抗自然。'],
  ['thank', '/θæŋk/', 'v.', '感谢', 'Thank you for sharing with me!', '谢谢你和我分享！'],
  ['that', '/ðæt/', 'pron./det.', '那；那个', 'Look at that tall bamboo tree.', '看那棵高高的竹子。'],
  ['the', '/ðə/', 'art.', '这；那（定冠词）', 'The sun shines in the sky.', '太阳照耀在天空中。'],
  ['their', '/ðeə(r)/', 'pron.', '他们的', 'Children love their new bridge.', '孩子们喜欢他们的新桥。'],
  ['there', '/ðeə(r)/', 'adv.', '那里；存在（there are 有）', 'There are sweet apples in the basket.', '篮子里有甜苹果。'],
  ['they', '/ðeɪ/', 'pron.', '他们；它们', 'They built a strong bridge together.', '他们一起建了一座结实的桥。'],
  ['thing', '/θɪŋ/', 'n.', '事物；东西', 'Every small thing can start an adventure.', '每件小事都能开启一段奇遇。'],
  ['think', '/θɪŋk/', 'v.', '思考；认为', 'Think carefully before you draw.', '画之前仔细想一想。'],
  ['this', '/ðɪs/', 'pron./det.', '这；这个', 'This picture book is interesting.', '这本绘本很有趣。'],
  ['tie', '/taɪ/', 'v.', '系；捆绑', 'They helped tie the bamboo frames.', '他们帮忙捆绑竹架。'],
  ['time', '/taɪm/', 'n.', '时间；时候', 'Time for breakfast!', '该吃早餐啦！'],
  ['tiny', '/ˈtaɪni/', 'adj.', '极小的；微小的', 'A tiny brown squirrel hopped by.', '一只小小的棕色松鼠跳过来。'],
  ['to', '/tuː/', 'prep.', '向；到；去', 'Walk to school safely.', '安全地走去上学。'],
  ['today', '/təˈdeɪ/', 'n./adv.', '今天', 'Today is a sunny Saturday.', '今天是一个晴朗的星期六。'],
  ['together', '/təˈɡeðə(r)/', 'adv.', '一起；共同', 'Let us play together!', '让我们一起玩吧！'],
  ['tom', '/tɒm/', 'n.', '汤姆（男孩名）', 'Tom drinks cold milk.', '汤姆喝冷牛奶。'],
  ['tonight', '/təˈnaɪt/', 'adv./n.', '今晚', 'Where are you traveling tonight?', '今晚你要去哪里旅行呀？'],
  ['travel', '/ˈtrævl/', 'v.', '旅行；行进', 'The little boat travels across the sea.', '小船航行过大海。'],
  ['tree', '/triː/', 'n.', '树', 'Put the blanket under the shady tree.', '把毯子铺在阴凉的大树下。'],
  ['true', '/truː/', 'adj.', '真正的；真实的', 'True science respects nature.', '真正的科学尊重自然。'],
  ['try', '/traɪ/', 'v.', '尝试；努力', 'Try to read this sentence aloud!', '试着大声读出这个句子！'],
  ['twelve', '/twelv/', 'num.', '十二', 'Lin is twelve years old.', '林今年十二岁。'],
  ['two', '/tuː/', 'num.', '二；两个', 'A river divided two villages.', '一条河隔开了两个村庄。'],

  // U
  ['under', '/ˈʌndə(r)/', 'prep.', '在……下面', 'Momo wakes up under a bamboo tree.', '莫莫在一棵竹子下醒来。'],
  ['underwater', '/ˌʌndəˈwɔːtə(r)/', 'adv./adj.', '在水下', 'The stepping stones disappeared underwater.', '汀步石淹没在水下了。'],
  ['up', '/ʌp/', 'adv.', '向上；起来', 'Wake up! Morning is here.', '醒醒吧！早晨到了。'],
  ['us', '/ʌs/', 'pron.', '我们（宾格）', 'Let us read together.', '让我们一起读吧。'],
  ['use', '/juːz/', 'v.', '使用；运用', 'Use your imagination!', '发挥你的想象力！'],

  // V
  ['valley', '/ˈvæli/', 'n.', '山谷；溪谷', 'A misty valley sits near the mountains.', '山边有一座雾蒙蒙的山谷。'],
  ['very', '/ˈveri/', 'adv.', '非常；很', 'The apples are very sweet.', '这些苹果非常甜。'],
  ['village', '/ˈvɪlɪdʒ/', 'n.', '村庄', 'Two peaceful villages share the river.', '两个宁静的村庄共享这条河。'],

  // W
  ['wake', '/weɪk/', 'v.', '醒来（wake up 醒来）', 'I wake up early every morning.', '我每天早晨都很早醒来。'],
  ['walk', '/wɔːk/', 'v./n.', '走；散步', 'Children walk safely to school.', '孩子们安全地走去上学。'],
  ['walkway', '/ˈwɔːkweɪ/', 'n.', '步道；人行通道', 'They laid a curved walkway over the river.', '他们在河上铺了一座拱形人行桥。'],
  ['warm', '/wɔːm/', 'adj.', '温暖的', 'The warm sun shines on the park.', '温暖的阳光照耀着公园。'],
  ['water', '/ˈwɔːtə(r)/', 'n.', '水', 'The paper boat floats on quiet water.', '纸船漂在平静的水面上。'],
  ['we', '/wiː/', 'pron.', '我们', 'We roll on the soft grass.', '我们在软草地上打滚。'],
  ['weather', '/ˈweðə(r)/', 'n.', '天气', 'The weather is warm and sunny.', '天气温暖又晴朗。'],
  ['weave', '/wiːv/', 'v.', '编织', 'Lin planned to weave bamboo baskets.', '林打算编织竹筐。'],
  ['wet', '/wet/', 'adj.', '湿的', 'Take the paper boat before it gets wet.', '在纸船湿透前把它拿起来。'],
  ['what', '/wɒt/', 'pron./det.', '什么；多么', 'What a wonderful picnic!', '多么棒的一次野餐啊！'],
  ['when', '/wen/', 'conj./adv.', '当……时候；什么时候', 'When the storm came, the bridge stood firm.', '暴风雨来临时，桥稳稳地立着。'],
  ['whenever', '/wenˈevə(r)/', 'conj.', '每当；无论何时', 'Whenever heavy rain arrived, the river rose.', '每当大雨来临，河水就会上涨。'],
  ['where', '/weə(r)/', 'adv.', '在哪里；去哪里', 'Where are you traveling tonight?', '你今晚要去哪里旅行？'],
  ['whisper', '/ˈwɪspə(r)/', 'v.', '低语；轻声说', 'Mia whispered to her little paper boat.', '米娅轻声对她的小纸船说话。'],
  ['white', '/waɪt/', 'adj.', '白色的', 'She folded a white paper boat.', '她折了一只白色的纸船。'],
  ['who', '/huː/', 'pron.', '谁；……的人', 'Engineers who guided rivers with bamboo.', '用竹笼引导河水的工程师们。'],
  ['wind', '/wɪnd/', 'n.', '风', 'The wind carries the kite high.', '风把风筝送到高空。'],
  ['windowsill', '/ˈwɪndəʊsɪl/', 'n.', '窗台', 'She placed the boat on her windowsill.', '她把纸船放在窗台上。'],
  ['wisely', '/ˈwaɪzli/', 'adv.', '明智地；充满智慧地', 'Lin pointed to the river and smiled wisely.', '林指着河水，露出充满智慧的微笑。'],
  ['with', '/wɪð/', 'prep.', '和……一起；用', 'Play with your friends!', '和你的朋友们一起玩！'],
  ['wonderful', '/ˈwʌndəfl/', 'adj.', '美妙的；精彩的', 'What a wonderful story!', '多么精彩的故事！'],
  ['wooden', '/ˈwʊdn/', 'adj.', '木制的', 'Wooden stepping stones crossed the creek.', '木质汀步横跨小溪。'],
  ['word', '/wɜːd/', 'n.', '单词；话语', 'Tap any word to hear it!', '点击任意单词即可听发音！'],
  ['work', '/wɜːk/', 'v./n.', '工作；合作；起作用', 'Working together makes us strong.', '齐心协力让我们更强大。'],
  ['world', '/wɜːld/', 'n.', '世界', 'Books open a door to the big world.', '书本打开通往大世界的大门。'],

  // Y
  ['year', '/jɪə(r)/', 'n.', '年；岁', 'He is twelve years old.', '他十二岁。'],
  ['yellow', '/ˈjeləʊ/', 'adj.', '黄色的', 'Mom spreads a yellow blanket.', '妈妈铺开一条黄色毯子。'],
  ['yes', '/jes/', 'adv.', '是的', 'Yes, I love reading!', '是的，我喜欢阅读！'],
  ['you', '/juː/', 'pron.', '你；你们', 'You did a great job!', '你做得真棒！'],
  ['young', '/jʌŋ/', 'adj.', '年轻的；年少的', 'Lin is a clever young inventor.', '林是一位聪明的少年发明家。'],
  ['your', '/jɔː(r)/', 'pron.', '你的；你们的', 'Use your imagination!', '发挥你的想象力！'],
  ['yummy', '/ˈjʌmi/', 'adj.', '美味的；好吃的', 'The picnic basket is full of yummy food.', '野餐篮里装满了美味的食物。'],
];

const DICT_MAP = new Map<string, DictEntry>();
for (const [word, phonetic, pos, meaningZh, exampleEn, exampleZh] of RAW_ENTRIES) {
  DICT_MAP.set(word.toLowerCase(), {
    word,
    phonetic,
    pos,
    meaningZh,
    exampleEn,
    exampleZh,
  });
}
for (const [word, pos, meaningZh, phonetic] of [...EXTRA_DICT_ENTRIES, ...V4_DICT_ENTRIES, ...SPOKEN_DICT_ENTRIES]) {
  const key = word.toLowerCase();
  if (!DICT_MAP.has(key)) {
    DICT_MAP.set(key, {
      word,
      phonetic: phonetic || '',
      pos,
      meaningZh,
      exampleEn: '',
      exampleZh: '',
    });
  }
}

const IRREGULAR_LEMMAS: Record<string, string> = {
  children: 'child',
  leaves: 'leaf',
  shelves: 'shelf',
  mice: 'mouse',
  feet: 'foot',
  teeth: 'tooth',
  men: 'man',
  women: 'woman',
  went: 'go',
  goes: 'go',
  saw: 'see',
  seen: 'see',
  ate: 'eat',
  made: 'make',
  came: 'come',
  felt: 'feel',
  kept: 'keep',
  built: 'build',
  laid: 'lay',
  blew: 'blow',
  drew: 'draw',
  flew: 'fly',
  flies: 'fly',
  became: 'become',
  began: 'begin',
  grew: 'grow',
  knew: 'know',
  known: 'know',
  gave: 'give',
  took: 'take',
  said: 'say',
  sat: 'sit',
  ran: 'run',
  had: 'have',
  has: 'have',
  was: 'be',
  were: 'be',
  does: 'do',
  did: 'do',
  brought: 'bring',
  thought: 'think',
  found: 'find',
  shone: 'shine',
  dreamed: 'dream',
  dreamt: 'dream',
  bought: 'buy',
  fell: 'fall',
  forgot: 'forget',
  held: 'hold',
  hid: 'hide',
  hung: 'hang',
  knelt: 'kneel',
  led: 'lead',
  left: 'leave',
  lost: 'lose',
  rang: 'ring',
  rose: 'rise',
  sang: 'sing',
  slept: 'sleep',
  slid: 'slide',
  stood: 'stand',
  threw: 'throw',
  told: 'tell',
  woke: 'wake',
  won: 'win',
  wrote: 'write',
  drove: 'drive',
  heard: 'hear',
  carried: 'carry',
  carries: 'carry',
  tried: 'try',
  tries: 'try',
  cried: 'cry',
  cries: 'cry',
  hurried: 'hurry',
  buried: 'bury',
  replied: 'reply',
  smiling: 'smile',
  sailing: 'sail',
  observing: 'observe',
  working: 'work',
  blocking: 'block',
  fighting: 'fight',
  traveling: 'travel',
  travelling: 'travel',
  stepping: 'stepping',
  rushing: 'rushing',
  baking: 'bake',
  breathing: 'breathe',
  bubbling: 'bubble',
  facing: 'face',
  reducing: 'reduce',
  solving: 'solve',
  sparkling: 'sparkle',
  trading: 'trade',
  shimmering: 'shimmer',
  tiptoed: 'tiptoe',
  begun: 'begin',
  bookshelves: 'bookshelf',
  broke: 'break',
  caught: 'catch',
  chose: 'choose',
  crept: 'creep',
  drank: 'drink',
  fishermen: 'fisherman',
  fled: 'flee',
  froze: 'freeze',
  got: 'get',
  grandchildren: 'grandchild',
  grown: 'grow',
  halves: 'half',
  lying: 'lie',
  met: 'meet',
  overcame: 'overcome',
  paid: 'pay',
  sank: 'sink',
  sent: 'send',
  shook: 'shake',
  shot: 'shoot',
  spun: 'spin',
  stolen: 'steal',
  struck: 'strike',
  swam: 'swim',
  swept: 'sweep',
  swung: 'swing',
  taught: 'teach',
  understood: 'understand',
  wept: 'weep',
  wove: 'weave',
  woven: 'weave',
  written: 'write',
  bidding: 'bid',
  bouncing: 'bounce',
  bullying: 'bully',
  coding: 'code',
  hiring: 'hire',
  misusing: 'misuse',
  pollinating: 'pollinate',
  recycling: 'recycle',
  saving: 'save',
  teasing: 'tease',
  thriving: 'thrive',
  toppling: 'topple',
  trembling: 'tremble',
  updating: 'update',
  happiest: 'happy',
  healthier: 'healthy',
  loveliest: 'lovely',
  mightier: 'mighty',
  silliest: 'silly',
};

export function cleanWordToken(raw: string): string {
  // Normalize curly apostrophes and trim surrounding non-letters
  let cleaned = raw
    .trim()
    .replace(/’/g, "'")
    .replace(/^[^a-zA-Z]+|[^a-zA-Z]+$/g, '');
  // Keep known contractions like let's / it's / what's / that's intact, while stripping possessive 's (e.g. Mia's -> Mia)
  const lower = cleaned.toLowerCase();
  if (lower.endsWith("'s") && !DICT_MAP.has(lower)) {
    cleaned = cleaned.slice(0, -2);
  }
  return cleaned;
}

/**
 * Generates a collision-free filename slug for `/audio/words/<slug>.mp3`.
 * Keeps plain words identical (e.g. "were" -> "were", "well" -> "well") so existing caches stay valid,
 * while converting apostrophes to underscores (e.g. "we're" -> "we_re", "we'll" -> "we_ll", "don't" -> "don_t")
 * so contractions never collide with unrelated words ("were", "well", "shed", "ill").
 */
export function wordAudioSlug(raw: string): string {
  const cleaned = cleanWordToken(raw).replace(/’/g, "'").toLowerCase();
  return cleaned
    .replace(/'/g, '_')
    .replace(/[^a-z0-9_-]/g, '')
    .replace(/^_+|_+$/g, '');
}

function generateCandidates(lower: string): string[] {
  const candidates: string[] = [lower];
  if (IRREGULAR_LEMMAS[lower]) {
    candidates.push(IRREGULAR_LEMMAS[lower]);
  }

  // Handle hyphenated words (e.g. twelve-year-old -> try parts too)
  if (lower.includes('-')) {
    for (const part of lower.split('-')) {
      if (part) candidates.push(part);
    }
  }

  // Plural / 3rd person singular
  if (lower.endsWith('ies') && lower.length > 4) {
    candidates.push(`${lower.slice(0, -3)}y`);
  }
  if (lower.endsWith('es') && lower.length > 3) {
    candidates.push(lower.slice(0, -2));
    candidates.push(lower.slice(0, -1));
  }
  if (lower.endsWith('s') && lower.length > 2) {
    candidates.push(lower.slice(0, -1));
  }

  // Past tense -ed
  if (lower.endsWith('ied') && lower.length > 4) {
    candidates.push(`${lower.slice(0, -3)}y`);
  }
  if (lower.endsWith('ed') && lower.length > 3) {
    const stem = lower.slice(0, -2);
    candidates.push(stem);
    candidates.push(`${stem}e`);
    if (stem.length >= 2 && stem[stem.length - 1] === stem[stem.length - 2]) {
      candidates.push(stem.slice(0, -1));
    }
  }

  // Present participle -ing
  if (lower.endsWith('ing') && lower.length > 4) {
    const stem = lower.slice(0, -3);
    candidates.push(stem);
    candidates.push(`${stem}e`);
    if (stem.length >= 2 && stem[stem.length - 1] === stem[stem.length - 2]) {
      candidates.push(stem.slice(0, -1));
    }
  }

  // Comparative / superlative -ier / -iest / -er / -est
  if (lower.endsWith('ier') && lower.length > 4) {
    candidates.push(`${lower.slice(0, -3)}y`);
  }
  if (lower.endsWith('iest') && lower.length > 5) {
    candidates.push(`${lower.slice(0, -4)}y`);
  }
  if (lower.endsWith('er') && lower.length > 4) {
    const stem = lower.slice(0, -2);
    candidates.push(stem);
    candidates.push(`${stem}e`);
    if (stem.length >= 2 && stem[stem.length - 1] === stem[stem.length - 2]) {
      candidates.push(stem.slice(0, -1));
    }
  }
  if (lower.endsWith('est') && lower.length > 5) {
    const stem = lower.slice(0, -3);
    candidates.push(stem);
    candidates.push(`${stem}e`);
    if (stem.length >= 2 && stem[stem.length - 1] === stem[stem.length - 2]) {
      candidates.push(stem.slice(0, -1));
    }
  }

  return Array.from(new Set(candidates));
}

export function lookupWord(rawToken: string): LookupResult {
  const cleaned = cleanWordToken(rawToken);
  const lower = cleaned.toLowerCase();
  if (!lower) {
    return { query: rawToken, normalized: '', entry: null };
  }

  const candidates = generateCandidates(lower);
  for (const candidate of candidates) {
    const hit = DICT_MAP.get(candidate);
    if (hit) {
      return {
        query: cleaned,
        normalized: lower,
        matchedLemma: candidate !== lower ? candidate : undefined,
        entry: hit,
      };
    }
  }

  return {
    query: cleaned,
    normalized: lower,
    entry: null,
  };
}

export function getDictionaryCount(): number {
  return DICT_MAP.size;
}
