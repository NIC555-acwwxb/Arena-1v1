import {mkdirSync,writeFileSync} from 'node:fs'
import {dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
const out=fileURLToPath(new URL('./out/',import.meta.url))
const files=new Map()
function file(path,data){files.set(path,typeof data==='string'?data:JSON.stringify(data,null,2))}
function fn(key,...lines){file('data/arena/function/'+key+'.mcfunction',lines.flat(Infinity).filter(Boolean).join('\n')+'\n')}
const fun=k=>'function arena:'+k
const cond=(c,a)=>'execute '+c+' run '+a
const test=(k,v,a)=>cond('if score #'+k+' ar matches '+v,a)
const set=(k,v)=>'scoreboard players set #'+k+' ar '+v
const as=(who,k)=>cond('as '+who+' at @s',fun(k))
const t=(text,color='gray',bold=false)=>({text,color,bold})
const btn=(label,c,color='aqua')=>({...t('  ['+label+']',color,true),click_event:{action:'run_command',command:'/'+c}})
const op=(s,k,c)=>btn(s,fun(k),c)
const act=(s,n,c)=>btn(s,'trigger arena set '+n,c)
const who=(selector,color='white')=>({selector,color})
const value=(objective,name='@s',color='yellow')=>({score:{name,objective},color})
const say=(target,...a)=>'tellraw '+target+' '+JSON.stringify(['',...a])
const me=(...a)=>say('@s',...a)
const error=s=>me(t(s,'red'))
const reject=(c,s)=>cond(c,'return run '+error(s))
const idle=reject('if score #phase ar matches 1..','请先结束当前对决。')
const player='execute unless entity @s[type=player] run return 0'
const vault='execute in arena:vault run '
const q='@a[tag=ar.queue]',red='@a[tag=ar.red]',blue='@a[tag=ar.blue]',playing='@a[tag=ar.live]'
const modes=['survival','creative','adventure']
const points=[['red','红方','red'],['blue','蓝方','aqua'],['home','返回','green']]
const record=(root,fields)=>fields.map((k,i)=>'data modify storage arena:cfg '+root+'.'+k+' set from entity @s '+(i<3?'Pos['+i+']':'Rotation['+(i-3)+']'))
const tp=k=>fun('point/tp')+' with storage arena:cfg '+k
file('pack.mcmeta',{pack:{min_format:[129,0],max_format:[129,0],description:'擂台赛  |  1v1 自主报名 · 房主点名  |  Java 26.4'}})
for(const k of ['load','tick'])file('data/minecraft/tags/function/'+k+'.json',{values:['arena:'+k]})
file('data/arena/dimension/vault.json',{type:'minecraft:overworld',generator:{type:'minecraft:flat',settings:{biome:'minecraft:the_void',layers:[{block:'minecraft:air',height:1}],structure_overrides:[],features:false,lakes:false}}})
file('data/arena/item_modifier/loan.json',{type:'minecraft:set_custom_data',tag:'{arena_loan:1b}'})
fn('load',['ar dummy','arena trigger','ar_id dummy','ar_side dummy','ar_game dummy','ar_pending dummy','ar_mode dummy','ar_out minecraft.custom:minecraft.leave_game','ar_dead deathCount','ar_win dummy {"text":"⚔ 擂台胜场","color":"gold"}','ar_loss dummy','ar_run dummy','ar_best dummy','ar_sort dummy','ar_rate dummy'].map(x=>'scoreboard objectives add '+x),
  ['phase','round','id','rank','side','red','blue'].map(k=>cond('unless score #'+k+' ar matches 0..',set(k,0))),
  set('100',100),set('ready',0),vault+'forceload add 0 0',
  'scoreboard players enable @a arena')
fn('tick',
  test('ready',0,vault+fun('bag/init')),
  'execute as @a[scores={ar_out=1..},tag=ar.queue] run function arena:leave',
  'execute as @a[scores={arena=1..}] at @s run function arena:input',
  'execute as @a[scores={arena=..-1}] run scoreboard players set @s arena 0',
  'scoreboard players enable @a arena',
  test('phase','1..',fun('match/tick')),
  as('@a[scores={ar_pending=1}]','bag/check'))
fn('input',...['menu','join','leave','rank/show','stats'].map((k,i)=>cond('if score @s arena matches '+(i+1),fun(k))),
  'scoreboard players set @s arena 0')
fn('menu',me(t('⚔  1v1 擂台赛','gold',true),t('    房主从报名名单中选择两人')),
  cond('if entity @s[tag=ar.queue]',me(t('已报名  ·  等待房主选人','green'),act('取消报名',3,'red'))),
  cond('unless entity @s[tag=ar.queue] unless score @s ar_pending matches 1',me(act('我要报名',2,'green'),t('    赛后自动退出报名'))),
  cond('if score @s ar_pending matches 1',me(t('正在对决或等待返场。','yellow'))),
  me(t('等待中  '),who(q)),me(act('我的战绩',5),act('胜场榜',4,'gold'),act('刷新',1,'gray')))
fn('join',reject('if score @s ar_pending matches 1','请先完成返场。'),
  reject('if entity @s[gamemode=spectator]','请先退出旁观模式。'),
  reject('unless dimension minecraft:overworld','请到主世界报名。'),
  cond('unless score @s ar_id matches 1..',fun('id')),
  'scoreboard players set @s ar_out 0','tag @s add ar.queue',fun('menu'))
fn('id','scoreboard players add #id ar 1','scoreboard players operation @s ar_id = #id ar')
fn('leave','tag @s remove ar.queue',...['red','blue'].map(k=>cond('if score #'+k+' ar = @s ar_id',set(k,0))),
  me(t('已退出等待名单。'),act('重新报名',2,'green')))
fn('admin',player,me(t('⚔  1v1  /  房主管理','gold',true),op('刷新','admin','gray'),op('通知报名','invite','green')),
  me(t('站在目标位置设置  '),...points.map(([k,s,c])=>op(s+'点','set_'+k,c))),
  me(t('保存装备模板  '),op('脚下单箱','kit_box'),op('复制我的装备','kit_save')),
  me(t('胜场榜  '),op('开启','rank/on','green'),op('关闭','rank/off','red'),op('查看','rank/show','gold')),
  me(t('侧边栏  '),op('显示胜场','rank/sidebar'),op('隐藏','rank/hide','gray')),
  ...[...points,['kit','装备','yellow']].map(([k,s])=>cond('unless data storage arena:cfg '+k,me(t('未设置  '+(k==='kit'?s:s+'点'),'red')))),
  test('ready',0,error('背包缓冲区未就绪。首次安装请完整重启服务器。')),
  test('phase',0,fun('roster')),test('phase','1..',me(t('对决进行中','yellow'),op('中止本场','stop','red'))))
fn('invite',say('@a',t('⚔  擂台开放报名','gold',true),act('参加',2,'green'),act('取消',3,'red'),act('菜单',1),t('   /trigger arena')))
fn('roster','tag @s add ar.host',me(t('点击名字旁的按钮指定红蓝双方','yellow')),
  cond('unless entity '+q,me(t('暂无报名玩家。'))),as(q,'row'),
  'tag @s remove ar.host',me(op('开始对决','start','green'),op('清空本次选择','reset','gray')))
fn('row','execute store result storage arena:tmp row.id int 1 run scoreboard players get @s ar_id',
  fun('buttons')+' with storage arena:tmp row',
  ...points.slice(0,2).map(([k,s,c])=>cond('if score #'+k+' ar = @s ar_id',say('@a[tag=ar.host]',t('   ↳ 已选为'+s,c)))))
fn('buttons','$'+say('@a[tag=ar.host]',who('@s'),op('红方','red {id:$(id)}','red'),op('蓝方','blue {id:$(id)}','aqua')))
for(const [k,s,c] of points){
  fn('set_'+k,player,idle,reject('unless dimension minecraft:overworld','请在主世界设置点位。'),
    record(k,['x','y','z','yaw','pitch']),me(t(s+'点已保存，含朝向。',c),op('管理','admin')))
  if(k==='home')continue
  const other=k==='red'?'blue':'red'
  fn(k,player,idle,'$execute unless entity @a[tag=ar.queue,scores={ar_id=$(id)}] run return run '+error('这名玩家已不在报名名单。'),
    '$'+set(k,'$(id)'),cond('if score #'+other+' ar = #'+k+' ar',set(other,0)),fun('roster'))
}
fn('reset',idle,set('red',0),set('blue',0),fun('roster'))
fn('point/tp','$return run execute in minecraft:overworld run tp @s $(x) $(y) $(z) $(yaw) $(pitch)')

// A single synchronous transfer uses two empty barrels in the private dimension.
// No world container is changed. Commit only after all 41 slots have copied.
const boxes=['0 -60 0','1 -60 0']
const slots=[...Array.from({length:36},(_,i)=>i<9?'hotbar.'+i:'inventory.'+(i-9)),'armor.head','armor.chest','armor.legs','armor.feet','weapon.offhand']
const clean=boxes.map(p=>'data remove block '+p+' Items')
const guard=['execute unless dimension arena:vault run return 0','execute unless loaded 0 -60 0 run return 0',boxes.map(p=>'execute unless block '+p+' barrel run return 0')]
const id=['a','b','c','d'].map((k,i)=>'data modify storage arena:tmp id.'+k+' set from entity @s UUID['+i+']')
const path='storage arena:bags bags.p$(a)_$(b)_$(c)_$(d)'
const transfer=(read,loan=false)=>slots.map((slot,i)=>{
 const a='entity @s '+slot,b='block '+boxes[Math.floor(i/27)]+' container.'+(i%27)
 const [from,to]=read?[a,b]:[b,a]
 return ['execute if items '+from+' * store success score #ok ar run item replace '+to+' from '+from+(loan?' arena:loan':''),
 test('ok',0,'return 0')]
})
fn('bag/init','execute unless dimension arena:vault run return 0','execute unless loaded 0 -60 0 run return 0',
  boxes.map(p=>cond('if block '+p+' air','setblock '+p+' barrel')),guard,set('ready',1))
fn('bag/read',guard,clean,set('ok',1),transfer(true),
  'data modify storage arena:tmp copy set value {a:[],b:[],ready:1b}',
  boxes.map((p,i)=>'data modify storage arena:tmp copy.'+'ab'[i]+' set from block '+p+' Items'),clean,'return 1')
const read=['execute store result score #read ar run '+fun('bag/read'),'execute unless score #read ar matches 1 run return 0']
const noCursor=['player.cursor','player.crafting.*'].map(slot=>reject('if items entity @s '+slot+' *','请先收起鼠标与合成栏上的物品。'))
fn('kit_save',player,idle,noCursor,set('saved',0),vault+fun('kit/copy'),test('saved',0,error('未能读取装备，请确认背包缓冲区已加载。')))
fn('kit/copy',read,'data modify storage arena:cfg kit set from storage arena:tmp copy',
  'data remove storage arena:tmp copy',set('saved',1),me(t('已复制你的背包、盔甲和副手。原物保留。','green'),op('管理','admin')))
fn('kit_box',player,idle,
  'execute if block ~ ~ ~ chest[type=single] run return run '+fun('kit/container'),
  'execute positioned ~ ~-1 ~ if block ~ ~ ~ chest[type=single] run return run '+fun('kit/container'),
  'execute positioned ~ ~-1 ~ if block ~ ~ ~ barrel run return run '+fun('kit/container'),
  error('请站在单个普通箱子或木桶上。'))
fn('kit/container',
  reject('unless data block ~ ~ ~ Items[0]','容器为空，原模板未变。'),
  'data modify storage arena:tmp box set value {a:[],b:[],ready:1b}',
  'data modify storage arena:tmp box.a set from block ~ ~ ~ Items',
  ...Array.from({length:5},(_,i)=>[
    'data modify storage arena:tmp box.b append from storage arena:tmp box.a[{Slot:'+(22+i)+'b}]',
    'execute if data storage arena:tmp box.b[{Slot:'+(22+i)+'b}] run data modify storage arena:tmp box.b[{Slot:'+(22+i)+'b}].Slot set value '+(9+i)+'b',
    'data remove storage arena:tmp box.a[{Slot:'+(22+i)+'b}]']),
  'data modify storage arena:cfg kit set from storage arena:tmp box','data remove storage arena:tmp box',
  me(t('已保存容器模板。最后五格依次为头、胸、腿、脚、副手。','green'),op('管理','admin')))
fn('bag/save',guard,id,read,
  'execute store result storage arena:tmp copy.xp int 1 run experience query @s levels',
  'execute store result storage arena:tmp copy.pts int 1 run experience query @s points',
  fun('bag/commit')+' with storage arena:tmp id')
fn('bag/commit','$execute if data '+path+' run return 0',
  '$execute store success score #ok ar run data modify '+path+' set from storage arena:tmp copy',
  'execute unless score #ok ar matches 1 run return 0','data remove storage arena:tmp copy',
  'scoreboard players set @s ar_pending 1',
  modes.map((m,i)=>cond('if entity @s[gamemode='+m+']','scoreboard players set @s ar_mode '+i)),
  'scoreboard players operation @s ar_game = #round ar',
  'scoreboard players set @s ar_out 0','scoreboard players set @s ar_dead 0',
  'clear @s','experience set @s 0 points','experience set @s 0 levels',
  'scoreboard players add #saved ar 1')
const put=(source,loan)=>[guard,clean,
 boxes.map((p,i)=>'data modify block '+p+' Items set from storage '+source+'.'+'ab'[i]),
 'clear @s',set('ok',1),transfer(false,loan),clean]
fn('bag/give',put('arena:cfg kit',true),'scoreboard players add #given ar 1')
fn('bag/check',
  'execute if score #phase ar matches 1.. if score @s ar_game = #round ar run return 0',
  // A missing fighter receives their loss once on reconnect.
  'execute if score @s ar_side matches 1.. store result storage arena:tmp history.round int 1 run scoreboard players get @s ar_game',
  cond('if score @s ar_side matches 1..',fun('rank/check')+' with storage arena:tmp history'),
  'scoreboard players set @s ar_side 0',
  'execute unless score #ready ar matches 1 run return 0',
  'execute store result score #hp ar run data get entity @s Health 1000',
  'execute unless score #hp ar matches 1.. run return 0',
  vault+fun('bag/restore'))
fn('bag/restore',guard,id,'data remove storage arena:tmp saved',fun('bag/fetch')+' with storage arena:tmp id',
  'execute unless data storage arena:tmp saved.ready run return 0',
  put('arena:tmp saved',false),read,
  ...['a','b'].map(k=>['execute store success score #diff ar run data modify storage arena:tmp copy.'+k+' set from storage arena:tmp saved.'+k,test('diff',1,'return 0')]),
  'execute store success score #back ar run '+tp('home'),
  test('back',0,'return 0'),fun('bag/xp')+' with storage arena:tmp saved',
  modes.map((m,i)=>cond('if score @s ar_mode matches '+i,'gamemode '+m+' @s')),
  'effect clear @s','effect give @s instant_health 1 6 true','effect give @s saturation 1 10 true',
  'effect give @s fire_resistance 5 0 true','effect give @s resistance 3 4 true',
  'scoreboard players set @s ar_pending 0','scoreboard players set @s ar_out 0',
  fun('bag/drop')+' with storage arena:tmp id','data remove storage arena:tmp saved','data remove storage arena:tmp copy',
  me(t('已返场，背包已恢复。','green'),act('再次报名',2,'green'),act('我的战绩',5)))
fn('bag/fetch','$data modify storage arena:tmp saved set from '+path)
fn('bag/drop','$data remove '+path)
fn('bag/xp','$experience set @s $(xp) levels','$experience set @s $(pts) points')

const clearTags=['live','red','blue'].map(k=>'tag @a[tag=ar.'+k+'] remove ar.'+k)
const sideTags=points.slice(0,2).map(([k])=>cond('as '+q+' if score @s ar_id = #'+k+' ar','tag @s add ar.'+k))
const checkPoints=[...points,['kit','装备']].map(([k,s])=>reject('unless data storage arena:cfg '+k+'.'+(k==='kit'?'ready':'pitch'),'请先设置'+s+(k==='kit'?'模板':'点')+'。'))
fn('start',idle,checkPoints,reject('unless score #ready ar matches 1','背包缓冲区未就绪，请检查是否已完整重启。'),
  clearTags,sideTags,reject('unless entity '+red+' unless entity '+blue,'请先在管理菜单中选择两名报名玩家。'),
  reject('unless entity '+red,'请重新选择红方。'),reject('unless entity '+blue,'请重新选择蓝方。'),
  reject('if score #red ar = #blue ar','请选择两名不同的玩家。'),
  'tag '+red+' add ar.live','tag '+blue+' add ar.live',
  set('checked',0),as(playing,'match/validate'),
  reject('unless score #checked ar matches 2','选手暂时无法参赛。请两人回主世界、下坐骑并收好合成栏及鼠标物品。'),
  'scoreboard players add #round ar 1',set('saved',0),
  'execute as '+playing+' in arena:vault run '+fun('bag/save'),
  'execute unless score #saved ar matches 2 run return run '+fun('match/fail'),
  'scoreboard players set '+red+' ar_side 1','scoreboard players set '+blue+' ar_side 2',
  'tag '+playing+' remove ar.queue',set('red',0),set('blue',0),
  set('phase',1),set('time',101),as(playing,'match/prepare'),
  say('@a',t('⚔  ','gold'),who(red,'red'),t('   VS   ','gold',true),who(blue,'aqua')))
fn('match/validate',reject('unless dimension minecraft:overworld','请先回主世界。'),
  'execute if entity @s[gamemode=spectator] run return 0','execute if score @s ar_pending matches 1 run return 0',
  'execute if score @s ar_out matches 1.. run return 0',
  'execute if data entity @s RootVehicle run return 0',
  'execute store result score #hp ar run data get entity @s Health 1000',
  'execute unless score #hp ar matches 1.. run return 0',noCursor,'scoreboard players add #checked ar 1')
fn('match/fail',error('两人的背包未能全部暂存，已取消开局。'),clearTags)
fn('match/prepare','gamemode adventure @s','effect clear @s','effect give @s instant_health 1 6 true',
  'effect give @s saturation 1 10 true','effect give @s resistance 7 4 true',
  'effect give @s weakness 7 10 true','title @s times 0 16 4',fun('match/place'))
fn('match/place',cond('if score @s ar_side matches 1',tp('red')),cond('if score @s ar_side matches 2',tp('blue')))
fn('match/mark','tag @s add ar.live',
  'execute if score @s ar_dead matches 1.. run return 0','execute if score @s ar_out matches 1.. run return 0',
  'execute unless dimension minecraft:overworld run return 0',
  'execute store result score #hp ar run data get entity @s Health 1000',
  'execute unless score #hp ar matches 1.. run return 0',
  cond('if score @s ar_side matches 1','tag @s add ar.red'),cond('if score @s ar_side matches 2','tag @s add ar.blue'))
// Unrelated dropped items must never be removed.
const sweep='execute in minecraft:overworld as @e[type=item] if items entity @s contents *[custom_data~{arena_loan:1b}] run kill @s'
fn('match/tick',clearTags,
  'execute as @a[scores={ar_pending=1}] at @s if score @s ar_game = #round ar run '+fun('match/mark'),
  sweep,
  'execute unless entity '+red+' unless entity '+blue+' run return run '+fun('match/draw'),
  'execute unless entity '+red+' run return run '+fun('match/blue'),
  'execute unless entity '+blue+' run return run '+fun('match/red'),
  test('phase',1,fun('match/warmup')))
fn('match/warmup',as(playing,'match/place'),'scoreboard players remove #time ar 1',
  [5,4,3,2,1].map(n=>test('time',n*20,'title '+playing+' title '+JSON.stringify(t(''+n,'gold',true)))),
  test('time',0,fun('match/go')))
fn('match/go',set('given',0),'execute as '+playing+' in arena:vault run '+fun('bag/give'),
  'execute unless score #given ar matches 2 run return run '+fun('stop'),set('phase',2),
  'effect clear '+playing,'title '+playing+' title '+JSON.stringify(t('开战！','green',true)),
  'execute as '+playing+' at @s run playsound minecraft:block.note_block.pling master @s ~ ~ ~ 1 1.4')
for(const [k,s,c] of points.slice(0,2)){
  const winner=k==='red'?red:blue
  fn('match/'+k,as(winner,'rank/win'),as('@a[tag=ar.live,tag=!ar.'+k+']','rank/lose'),
    cond('unless entity @a[tag=ar.live,tag=!ar.'+k+']',fun('rank/forfeit')),
    say('@a',t('⚔  '+s+'获胜  ','gold',true),who(winner,c),t('    连胜 '),value('ar_run',winner)),
    fun('match/end'))
}
fn('match/draw',say('@a',t('双方同时出局，本场平局。','yellow')),fun('match/end'))
fn('stop',reject('unless score #phase ar matches 1..','目前没有比赛。'),
  say('@a',t('本场已中止，不计胜负。','yellow')),fun('match/end'))
fn('match/end',set('phase',0),
  'execute as @a[scores={ar_pending=1}] if score @s ar_game = #round ar run scoreboard players set @s ar_side 0',
  'title '+playing+' reset',clearTags,sweep)
fn('rank/win','scoreboard players add @s ar_win 1','scoreboard players add @s ar_run 1','scoreboard players operation @s ar_best > @s ar_run')
fn('rank/lose','scoreboard players add @s ar_loss 1','scoreboard players set @s ar_run 0')
fn('rank/forfeit','execute store result storage arena:tmp history.round int 1 run scoreboard players get #round ar',
  fun('rank/defer')+' with storage arena:tmp history')
fn('rank/defer','$scoreboard players set #lost$(round) ar 1')
fn('rank/check','$execute if score #lost$(round) ar matches 1 run '+fun('rank/lose'),'$scoreboard players reset #lost$(round) ar')
fn('stats',['ar_win','ar_loss','ar_run','ar_best'].map(k=>'scoreboard players add @s '+k+' 0'),
 'scoreboard players operation #total ar = @s ar_win','scoreboard players operation #total ar += @s ar_loss',
 'scoreboard players operation @s ar_rate = @s ar_win','scoreboard players operation @s ar_rate *= #100 ar',
 test('total','1..','scoreboard players operation @s ar_rate /= #total ar'),
 me(t('⚔  我的战绩    ','gold',true),value('ar_win'),t(' 胜   '),value('ar_loss'),t(' 负    胜率 '),value('ar_rate'),t('%')),
 me(t('当前连胜  '),value('ar_run'),t('    最高连胜  '),value('ar_best')))
fn('rank/on',set('rank',1),me(t('已开放聊天胜场榜。','green'),act('查看',4,'gold')))
fn('rank/off',set('rank',0),test('side',1,fun('rank/hide')),me(t('胜场榜已关闭，战绩继续记录。','yellow')))
fn('rank/sidebar',set('rank',1),set('side',1),'scoreboard objectives setdisplay sidebar ar_win',me(t('侧边栏已显示累计胜场。','green')))
fn('rank/hide',test('side',1,'scoreboard objectives setdisplay sidebar'),set('side',0),me(t('已关闭擂台侧边栏。')))
fn('rank/show',reject('unless score #rank ar matches 1','房主暂未开放胜场榜。'),
 me(t('⚔  在线胜场榜   ·   前 10 名','gold',true)),'scoreboard players reset @a ar_sort',
 'execute as @a[scores={ar_win=1..}] run scoreboard players operation @s ar_sort = @s ar_win',
 cond('unless entity @a[scores={ar_sort=1..}]',me(t('暂无获得胜场的在线玩家。'))),
 ...Array.from({length:10},(_,i)=>[
  set('max',0),'execute as @a[scores={ar_sort=1..}] run scoreboard players operation #max ar > @s ar_sort',
  'execute unless score #max ar matches 1.. run return 0',
  'execute as @a[scores={ar_sort=1..}] if score @s ar_sort = #max ar run tag @s add ar.top',
  me(t('  '+(i+1)+'   ',i<3?'gold':'gray'),who('@a[tag=ar.top,limit=1]'),t('   '),value('ar','#max'),t(' 胜')),
  'scoreboard players reset @a[tag=ar.top,limit=1] ar_sort','tag @a[tag=ar.top] remove ar.top']))
for(const [key,body] of files){
 if(key.endsWith('.mcfunction'))for(const [,ref] of body.matchAll(/function arena:([a-z_/]+)/g)){
   if(!files.has('data/arena/function/'+ref+'.mcfunction'))throw Error(key+' -> '+ref)
 }
 const path=out+'arena/'+key
 mkdirSync(dirname(path),{recursive:true})
 writeFileSync(path,body)
}
writeFileSync(out+'arena-list.txt',[...files.keys()].join('\n'))
console.log(files.size+' files')
