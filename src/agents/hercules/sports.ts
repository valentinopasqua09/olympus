// Every sport: usual minutes, usual effort (1-10), muscles, qualities, and its own fields.
export const MUSCLES = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'abs', 'lower back', 'glutes', 'thighs', 'hamstrings', 'calves'] as const;
export const QUALITIES = ['strength', 'muscle', 'power', 'cardio', 'speed', 'mobility', 'skill'] as const;
export type Muscle = (typeof MUSCLES)[number];
export type Quality = (typeof QUALITIES)[number];
export type Map12 = Record<Muscle, number>;
export interface Sport { id: string; name: string; minutes: number; effort: number; muscles: Map12; qualities: Record<Quality, number>; fields: string[] }

// id | name | minutes | effort | 12 muscles (0-9, order above) | 7 qualities (0-9, order above) | fields. Estimates from how each sport is played.
const TABLE = `gym|Gym|60|7|665443335642|9942121|exercise,sets,reps,kg
running|Running|40|6|010000325668|1219411|km,time,elevation,heart rate
walking|Walking|40|2|000000112223|0003010|km,steps
hiking|Hiking|150|4|011000235645|2217122|km,elevation,time
swimming|Swimming|45|6|488342432322|2328345|meters,stroke,time
cycling|Cycling|75|5|011001226845|2329312|km,time,elevation,watts
football|Football|80|7|011000325776|2247736|position,goals,assists,match or training
basketball|Basketball|75|7|124122325747|2267737|points,rebounds,assists,match or training
rugby|Rugby|80|8|566444557865|6687635|position,tries,tackles,match or training
handball|Handball|60|7|347243424645|3376646|goals,saves,match or training
volleyball|Volleyball|75|6|237132325737|2374647|sets won,aces,match or training
tennis|Tennis|75|6|346336434636|2256638|sets won,surface,opponent
padel|Padel|75|5|235235324535|1145537|sets won,partner
badminton|Badminton|60|6|136235324636|1156738|games won,singles or doubles
table tennis|Table tennis|45|4|123113212313|0032639|games won
squash|Squash|45|7|235235436746|2268737|games won
golf|Golf|180|3|233114443211|1132139|holes,score,handicap
boxing|Boxing|60|8|558364733426|3368736|rounds,sparring,bag
kickboxing|Kickboxing|60|8|447353836756|3368746|rounds,sparring,pads
judo|Judo|80|7|475638665643|6456448|throws,randori,ground
karate|Karate|70|6|335242635645|3265658|kata,kumite
mma|MMA|70|8|566546755644|5467548|rounds,striking,ground
jiu-jitsu|Jiu-jitsu|75|7|474638755553|5445358|rolls,technique
wrestling|Wrestling|70|8|576647777754|7677547|rounds,takedowns
taekwondo|Taekwondo|70|7|122111636766|3266778|kicks,sparring
fencing|Fencing|60|6|125234326745|1155749|touches,weapon
climbing|Climbing|90|6|285729632323|7643258|grade,routes,boulder or rope
gymnastics|Gymnastics|80|7|678566855543|8763489|apparatus,skills
yoga|Yoga|45|3|233122543342|2211195|style,poses
pilates|Pilates|45|4|122111845331|4321175|mat or machine
dance|Dance|70|5|122111435546|1236468|style,choreography
crossfit|CrossFit|50|9|566455667854|7777445|workout,time or rounds,kg
hiit|HIIT|25|9|434241636745|3458521|rounds,work seconds,rest seconds
calisthenics|Calisthenics|50|7|786675622322|8853255|exercise,sets,reps,added kg
rowing|Rowing|45|7|284515566752|5458313|meters,time,strokes per minute
skiing|Skiing|180|5|021012447944|4454557|runs,slope
snowboarding|Snowboarding|180|5|011001446845|3343458|runs,slope
ice skating|Ice skating|60|5|011000447744|2246658|laps,jumps
rollerblading|Rollerblading|60|5|011000447744|2247546|km,time
skateboarding|Skateboarding|75|4|011000424536|1143559|tricks,spot
surfing|Surfing|100|6|588253553422|3344458|waves,board,wave height
kayaking|Kayaking|80|5|387536641110|4336326|km,time,water
sailing|Sailing|150|4|254426543421|3222238|wind,boat
horse riding|Horse riding|60|4|021113444633|2212248|horse,jumps
triathlon|Triathlon|120|7|255121436857|2329425|swim meters,bike km,run km
athletics|Athletics|70|7|112110437888|5586946|event,mark,time
jump rope|Jump rope|20|7|114114312429|1247625|jumps,time
stretching|Stretching|20|2|111000111111|0000093|area,minutes
parkour|Parkour|70|7|465445646757|5475668|moves,spot
archery|Archery|60|2|166324210000|2111019|distance,score
baseball|Baseball|120|4|346245434533|3363648|position,hits,runs
hockey|Hockey|60|8|244325546744|4368737|position,goals,match or training
cricket|Cricket|150|4|246235333533|2243538|runs,wickets
water polo|Water polo|60|8|579453534631|4559547|goals,position
trampoline|Trampoline|45|5|012000535637|2264458|jumps,skills
ultimate|Ultimate frisbee|75|7|124112325756|1258727|points,match or training
diving|Diving|60|4|133111434433|2232368|height,dives
elliptical|Elliptical|35|5|232121215633|1217210|km,time,level
dumbbells|Dumbbells at home|35|6|645544323421|7721121|exercise,sets,reps,kg
core|Core training|20|6|111011962211|5411131|exercise,sets,reps
trail|Trail running|70|7|011000437768|3329424|km,elevation,time
futsal|Futsal|55|7|011000325776|2247847|goals,match or training
spikeball|Spikeball|40|5|124123324535|1155637|games won`;
const digits = <K extends string>(keys: readonly K[], text: string) => Object.fromEntries(keys.map((k, i) => [k, Number(text[i]) / 9])) as Record<K, number>;
export const SPORTS: Readonly<Record<string, Sport>> = Object.fromEntries(TABLE.split('\n').map((l) => { const [id, name, minutes, effort, m, q, fields] = l.split('|') as [string, string, string, string, string, string, string]; return [id, { id, name, minutes: Number(minutes), effort: Number(effort), muscles: digits(MUSCLES, m), qualities: digits(QUALITIES, q), fields: fields.split(',') }]; }));

/** What a gym session or one exercise works. The first muscles are the main ones. */
const work = (text: string): Partial<Map12> => Object.fromEntries(text.split(',').map((x) => { const [m, n] = x.split(':') as [Muscle, string]; return [m, Number(n)]; }));
export const SESSIONS: Record<string, Partial<Map12>> = {
  push: work('chest:1,shoulders:.8,triceps:.8,abs:.1'), pull: work('back:1,biceps:.8,forearms:.5,lower back:.3,shoulders:.2'), legs: work('thighs:1,glutes:.9,hamstrings:.8,calves:.5,lower back:.3'),
  upper: work('chest:.8,back:.8,shoulders:.7,biceps:.5,triceps:.5,forearms:.3'), lower: work('thighs:1,glutes:.9,hamstrings:.8,calves:.5,lower back:.4'), 'full body': work('thighs:.7,chest:.6,back:.6,glutes:.6,shoulders:.5,hamstrings:.5,triceps:.4,biceps:.3,lower back:.4,abs:.3'),
};
export const EXERCISES: Record<string, Partial<Map12>> = {
  'bench press': work('chest:1,triceps:.7,shoulders:.6'), 'overhead press': work('shoulders:1,triceps:.7,chest:.2,abs:.3'), dips: work('triceps:1,chest:.8,shoulders:.5'), 'push up': work('chest:1,triceps:.7,shoulders:.5,abs:.3'),
  'pull up': work('back:1,biceps:.7,forearms:.5,abs:.2'), 'lat pulldown': work('back:1,biceps:.6,forearms:.4'), row: work('back:1,biceps:.6,forearms:.4,lower back:.4,shoulders:.3'), curl: work('biceps:1,forearms:.5'),
  squat: work('thighs:1,glutes:.8,hamstrings:.5,lower back:.4,abs:.3'), 'leg press': work('thighs:1,glutes:.7,hamstrings:.4'), lunge: work('thighs:.9,glutes:.9,hamstrings:.5,calves:.3'), deadlift: work('lower back:1,hamstrings:.8,glutes:.9,back:.6,forearms:.6,thighs:.5'), 'hip thrust': work('glutes:1,hamstrings:.6,thighs:.3'),
  plank: work('abs:1,lower back:.4,shoulders:.3'), skills: work('shoulders:.8,abs:.7,back:.6,forearms:.5'),
};
/** Pain words to muscles that should rest. */
export const PAIN: Record<string, Muscle[]> = {
  knee: ['thighs', 'hamstrings', 'calves'], ankle: ['calves'], foot: ['calves'], leg: ['thighs', 'hamstrings', 'calves', 'glutes'], thigh: ['thighs', 'hamstrings'], calf: ['calves'], hip: ['glutes', 'thighs', 'hamstrings'], shoulder: ['shoulders', 'chest', 'triceps'],
  back: ['back', 'lower back'], wrist: ['forearms'], elbow: ['forearms', 'biceps', 'triceps'], hand: ['forearms'], arms: ['biceps', 'triceps', 'forearms'], ribs: ['chest', 'back', 'abs'], neck: ['shoulders', 'back'], head: [],
};
