import { pronunciationUrl } from './cambridgePronunciation.js?v=2.2.1';

// Short synthesized animal calls and action sounds. Quiet animals get a movement sound.
const effects = {
  bark: [245,100,.17,2,.24,'sawtooth',1100], meow: [710,310,.52,1,0,'sawtooth',1550],
  moo: [150,92,.75,1,0,'sawtooth',580], bleat: [410,270,.53,1,0,'sawtooth',1180],
  roar: [130,58,.66,1,0,'rough',720], growl: [95,64,.49,2,.52,'rough',520],
  quack: [340,210,.16,3,.24,'sawtooth',970], honk: [390,295,.30,2,.39,'square',920],
  chirp: [1800,3400,.12,3,.18,'sine',3600], song: [2100,3150,.19,4,.23,'sine',3900],
  croak: [165,92,.18,3,.26,'rough',610], trumpet: [460,260,.55,1,0,'sawtooth',1820],
  cluck: [440,240,.10,4,.16,'triangle',1250], whinny: [950,390,.57,1,0,'sawtooth',1770],
  chatter: [670,410,.12,4,.16,'triangle',1650], squeak: [2150,1290,.10,2,.14,'sine',3000],
  grunt: [172,94,.16,2,.23,'rough',870], coo: [430,310,.30,2,.34,'sine',850],
  hoot: [480,350,.34,2,.43,'sine',850], buzz: [163,198,.45,2,.46,'sawtooth',1150],
  hiss: [1200,820,.57,1,0,'noise',3400], splash: [650,250,.16,3,.15,'noise',1700],
  steps: [145,74,.08,4,.16,'triangle',470], crunch: [570,220,.10,3,.22,'noise',1950],
};
const animals = {
  ant:['walk','steps'], alligator:['walk','growl'], bear:['walk','growl'], bird:['fly','chirp'],
  cow:['nod','moo'], cat:['hop','meow'], dog:['hop','bark'], duck:['swim','quack'],
  elephant:['walk','trumpet'], frog:['hop','croak'], fish:['swim','splash'], giraffe:['nod','steps'],
  goose:['fly','honk'], goat:['hop','bleat'], hen:['nod','cluck'], horse:['hop','whinny'],
  insect:['fly','buzz'], jellyfish:['swim','splash'], kangaroo:['hop','steps'], lion:['nod','roar'],
  monkey:['hop','chatter'], mouse:['walk','squeak'], nightingale:['fly','song'], ox:['nod','moo'],
  octopus:['swim','splash'], pig:['walk','grunt'], panda:['nod','crunch'], 'queen bee':['fly','buzz'],
  snake:['swim','hiss'], tiger:['walk','roar'], yak:['nod','grunt'], zebra:['hop','whinny'],
  rabbit:['hop','steps'], turtle:['walk','steps'], owl:['fly','hoot'], dove:['fly','coo'],
  swan:['swim','honk'], fox:['hop','bark'], unicorn:['hop','steps'],
};
export function animalAction(word) {
  const entry = animals[word];
  if (!entry) return null;
  const [motion, effect] = entry;
  const label = { steps:'听脚步声', splash:'听水花声', crunch:'听吃竹子的声音', buzz:'听振翅声' }[effect] || '听它叫';
  return { motion, effect, label };
}

export function createEnglishAudio(notice) {
  let ctx, currentClip, loadTimer, revision = 0;
  const sources = new Set();
  function stop() {
    revision++;
    clearTimeout(loadTimer);
    if (currentClip) {
      currentClip.onplaying = currentClip.onended = currentClip.onerror = null;
      currentClip.pause();
      currentClip.removeAttribute('src');
      currentClip.load();
      currentClip = null;
    }
    for (const source of sources) source.stop();
    sources.clear();
  }
  function speak(text, useBackup = false) {
    stop();
    const official = pronunciationUrl(text);
    if (!official) {
      notice('这张卡还没有可用的词典录音。');
      return;
    }
    const file = /^[A-Z]$/.test(text) ? 'letter-' + text.toLowerCase() : text.toLowerCase().replaceAll(' ', '-');
    const clip = new Audio();
    currentClip = clip;
    const unavailable = useBackup ? '备用读音暂时无法播放。' : '原声文件暂时无法播放。';
    function failed(message, offerBackup = !useBackup) {
      if (clip !== currentClip) return;
      stop();
      const failedRevision = revision;
      notice(message + ' 再点原声按钮试试。', offerBackup ? () => {
        if (revision === failedRevision) speak(text, true);
      } : undefined);
    }
    clip.onerror = () => failed(unavailable);
    clip.onended = () => {
      if (clip !== currentClip) return;
      stop();
      notice('');
    };
    clip.onplaying = () => {
      if (clip !== currentClip) return;
      clearTimeout(loadTimer);
      notice(useBackup ? '正在播放本机备用读音。' : '');
    };
    notice(useBackup ? '正在加载本机备用读音…' : '正在加载剑桥美音…');
    clip.src = useBackup ? './src/assets/english/voice/' + file + '.wav?v=2.2.0' : official;
    loadTimer = setTimeout(() => failed('录音加载超时。'), 8000);
    clip.play().catch(error => {
      if (error?.name === 'NotAllowedError') failed('浏览器暂未允许播放声音。', false);
      else failed(unavailable);
    });
  }
  async function effect(id) {
    stop();
    notice('');
    const token = revision;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      ctx ??= new AudioContext();
      if (ctx.state !== 'running') await ctx.resume();
      if (token !== revision) return;
      const [from,to,duration,count,spacing,timbre,cutoff] = effects[id];
      for (let i = 0; i < count; i++) {
        const start = ctx.currentTime + .02 + i * spacing;
        const filter = ctx.createBiquadFilter(), gain = ctx.createGain();
        filter.type = 'lowpass'; filter.frequency.value = cutoff;
        filter.connect(gain); gain.connect(ctx.destination);
        gain.gain.setValueAtTime(.0001,start);
        gain.gain.exponentialRampToValueAtTime(.17,start+.018);
        gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
        let source;
        if (timbre === 'noise') {
          source = ctx.createBufferSource();
          const buffer = ctx.createBuffer(1,Math.ceil(ctx.sampleRate*duration),ctx.sampleRate);
          const data = buffer.getChannelData(0);
          for (let j=0;j<data.length;j++) data[j] = Math.random()*2-1;
          source.buffer = buffer;
        } else {
          source = ctx.createOscillator();
          source.type = timbre === 'rough' ? 'sawtooth' : timbre;
          source.frequency.setValueAtTime(from,start);
          source.frequency.exponentialRampToValueAtTime(to,start+duration);
          if (['rough','sawtooth'].includes(timbre)) {
            for (let j=1; j<duration*28; j++) {
              const f = from * (to/from) ** (j/(duration*28));
              source.frequency.setValueAtTime(f*(j%2 ? 1.09 : .94),start+j/28);
            }
          }
        }
        source.onended = () => { sources.delete(source); source.disconnect(); filter.disconnect(); gain.disconnect(); };
        source.connect(filter);
        source.start(start);
        sources.add(source);
        source.stop(start + duration);
      }
    } catch { if (token === revision) notice('请打开设备声音，再点一次。'); }
  }
  return { speak, effect, stop, destroy() { stop(); ctx?.close().catch(() => {}); } };
}
