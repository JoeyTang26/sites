/* 单篇演示数据：Unit 1 头痛的分类与治疗
   文本以《翻译.docx》为准；标注色按原文件中的黄/红批注保留。 */
window.APP_DATA = {
  meta: {
    title: '中医英语译练',
    subtitle: 'TCM ENGLISH · TRANSLATION PRACTICE'
  },
  units: [
    {
      id: 'u1',
      no: 1,
      enabled: true,
      titleZh: '头痛的分类与治疗',
      titleEn: 'Headaches',
      summary: '感冒引起的头痛 · 分类、治疗与整体思路',
      sentences: [
        {
          zh: '中医将头痛分为不同类型，每种类型采用不同的治疗方法。',
          zhHtml: '中医将头痛分为不同类型，每种类型采用不同的治疗方法。',
          en: 'In TCM, headaches are classified into different types, and each type is treated with different approaches.',
          template: 'In TCM, headaches are {{classified}} into different types, and each type is treated with different approaches.'
        },
        {
          zh: '由感冒引起的头痛主要分为风寒型与风热型。',
          zhHtml: '由感冒引起的头痛主要分为<mark class="hl hl-yellow">风寒型与风热型</mark>。',
          en: 'Headaches caused by colds are mainly divided into two types: wind-cold type and wind-heat type.',
          template: 'Headaches caused by colds are mainly divided into two types: {{windCold}} and {{windHeat}}.'
        },
        {
          zh: '风寒型使用温性草药来驱寒，风热型则用凉性药物来清热。',
          zhHtml: '风寒型使用<mark class="hl hl-yellow">温性草药来驱寒</mark>，风热型则用<mark class="hl hl-yellow">凉性药物来清热</mark>。',
          en: 'The wind-cold type is treated with warm-natured herbs to dispel cold, while the wind-heat type is treated with cool-natured herbs to clear heat.',
          template: 'The wind-cold type is treated with {{warmHerbs}} to {{dispelCold}}, while the wind-heat type is treated with {{coolHerbs}} to {{clearHeat}}.'
        },
        {
          zh: '中医治疗头痛不仅为了缓解疼痛，更注重整体健康。',
          zhHtml: '中医治疗头痛不仅为了缓解疼痛，更注重整体健康。',
          en: 'TCM treatment for headaches focuses not only on relieving pain but also on overall health.',
          template: 'TCM treatment for headaches focuses not only on relieving pain but also on overall health.'
        },
        {
          zh: '常用方法包括针灸、按揉穴位，有时也使用拔火罐。',
          zhHtml: '常用方法包括<mark class="hl hl-yellow">针灸、按揉穴位</mark>，有时也使用<mark class="hl hl-yellow">拔火罐</mark>。',
          en: 'Common methods include acupuncture, pressing and rubbing acupoints, and sometimes cupping therapy.',
          template: 'Common methods include {{acupuncture}}, {{acupoints}}, and sometimes {{cupping}}.'
        },
        {
          zh: '建议平时保持情绪稳定、生活规律，以预防头痛。',
          zhHtml: '建议平时保持情绪稳定、生活规律，以预防头痛。',
          en: 'It is also recommended to maintain emotional stability and a regular daily routine to prevent headaches.',
          template: 'It is also recommended to maintain emotional stability and a regular daily routine to prevent headaches.'
        },
        {
          zh: '这种整体治疗方法与西医结合使用时效果更好。',
          zhHtml: '这种整体治疗方法与西医结合使用时效果更好。',
          en: 'This holistic approach works better when combined with Western medicine.',
          template: 'This {{holistic}} approach works better when combined with Western medicine.'
        },
        {
          zh: '目前中国推广的中西医结合治疗方式，既吸收了传统智慧，也融合了现代医学理念。',
          zhHtml: '目前中国推广的<mark class="hl hl-yellow">中西医结合治疗方式</mark>，既吸收了传统智慧，也融合了现代医学理念。',
          en: 'The integrated treatment model currently promoted in China combines traditional wisdom with modern medical concepts.',
          template: 'The {{integrated}} currently promoted in China combines traditional wisdom with modern medical concepts.'
        }
      ],
      terms: [
        {
          id: 'classified',
          zh: '分为；归类',
          en: 'classified',
          zhMark: null,
          enMark: 'red',
          sentence: 0,
          hintEn: '以 c 开头的过去分词；classify A into B',
          hintZh: '首字：分',
          acceptEn: ['classified', 'categorized', 'categorised'],
          termAcceptEn: ['classified', 'categorized', 'categorised'],
          acceptZh: ['分为', '分类', '归类', '被分为', '划分'],
          distractorsEn: ['clarified', 'compared', 'composed'],
          distractorsZh: ['澄清', '比较', '组成'],
          note: 'classify A into B 把 A 分为 B；比 divide 更强调按标准归类，是这句里的“好词”。'
        },
        {
          id: 'windCold',
          zh: '风寒型',
          en: 'wind-cold type',
          zhMark: 'yellow',
          enMark: 'yellow',
          sentence: 1,
          hintEn: 'wind-… type；寒 = cold',
          hintZh: '首字：风',
          acceptEn: ['wind-cold type'],
          termAcceptEn: ['wind-cold type', 'wind-cold pattern'],
          acceptZh: ['风寒型', '风寒证'],
          distractorsEn: ['wind-heat type', 'wind-dampness type', 'wind-phlegm type'],
          distractorsZh: ['风热型', '风湿型', '风痰型'],
          note: '风邪 + 寒邪所致的表证；“证型”也常译作 pattern，所以也可说 wind-cold pattern。'
        },
        {
          id: 'windHeat',
          zh: '风热型',
          en: 'wind-heat type',
          zhMark: 'yellow',
          enMark: 'yellow',
          sentence: 1,
          hintEn: 'wind-… type；热 = heat',
          hintZh: '首字：风',
          acceptEn: ['wind-heat type'],
          termAcceptEn: ['wind-heat type', 'wind-heat pattern'],
          acceptZh: ['风热型', '风热证'],
          distractorsEn: ['wind-cold type', 'damp-heat type', 'wind-dryness type'],
          distractorsZh: ['风寒型', '湿热型', '风燥型'],
          note: '风邪 + 热邪；“风热型”与“风寒型”相对。'
        },
        {
          id: 'warmHerbs',
          zh: '温性草药',
          en: 'warm-natured herbs',
          zhMark: 'yellow',
          enMark: 'yellow',
          sentence: 2,
          hintEn: '以 warm 开头；药性 = nature',
          hintZh: '首字：温',
          acceptEn: ['warm-natured herbs'],
          termAcceptEn: ['warm-natured herbs', 'warm herbs'],
          acceptZh: ['温性草药', '温性药物', '温药'],
          distractorsEn: ['cool-natured herbs', 'cold-natured herbs', 'sweet-natured herbs'],
          distractorsZh: ['凉性草药', '寒性草药', '甘味草药'],
          note: '药性：warm-natured（温性）/ cool-natured（凉性）；nature 对应中药的“性”。'
        },
        {
          id: 'dispelCold',
          zh: '驱寒',
          en: 'dispel cold',
          zhMark: 'yellow',
          enMark: 'red',
          sentence: 2,
          hintEn: '以 d 开头；驱 = dispel',
          hintZh: '首字：驱',
          acceptEn: ['dispel cold', 'expel cold'],
          termAcceptEn: ['dispel cold', 'expel cold'],
          acceptZh: ['驱寒', '散寒', '祛寒'],
          distractorsEn: ['clear heat', 'resolve phlegm', 'tonify qi'],
          distractorsZh: ['清热', '化痰', '补气'],
          note: 'dispel cold 驱寒，clear heat 清热；是中医英语里的固定搭配，注意别译成 drive away。'
        },
        {
          id: 'coolHerbs',
          zh: '凉性药物',
          en: 'cool-natured herbs',
          zhMark: 'yellow',
          enMark: 'yellow',
          sentence: 2,
          hintEn: '以 cool 开头',
          hintZh: '首字：凉',
          acceptEn: ['cool-natured herbs'],
          termAcceptEn: ['cool-natured herbs', 'cool herbs'],
          acceptZh: ['凉性药物', '凉性草药', '凉药', '寒凉药物'],
          distractorsEn: ['warm-natured herbs', 'dry-natured herbs', 'mild-natured herbs'],
          distractorsZh: ['温性草药', '燥性草药', '平性草药'],
          note: '凉性药物；cool-natured 更贴近“药性”，cool herbs 更口语。'
        },
        {
          id: 'clearHeat',
          zh: '清热',
          en: 'clear heat',
          zhMark: 'yellow',
          enMark: 'red',
          sentence: 2,
          hintEn: '以 c 开头；清 = clear',
          hintZh: '首字：清',
          acceptEn: ['clear heat', 'clear away heat'],
          termAcceptEn: ['clear heat', 'clear away heat'],
          acceptZh: ['清热', '清除热邪'],
          distractorsEn: ['dispel cold', 'resolve dampness', 'nourish yin'],
          distractorsZh: ['驱寒', '化湿', '滋阴'],
          note: 'clear heat 清热；与 dispel cold 对举。'
        },
        {
          id: 'acupuncture',
          zh: '针灸',
          en: 'acupuncture',
          zhMark: 'yellow',
          enMark: null,
          sentence: 4,
          hintEn: '以 a 开头',
          hintZh: '首字：针',
          acceptEn: ['acupuncture'],
          termAcceptEn: ['acupuncture'],
          acceptZh: ['针灸'],
          distractorsEn: ['moxibustion', 'tuina', 'cupping therapy'],
          distractorsZh: ['艾灸', '推拿', '拔火罐'],
          note: '针灸；moxibustion 专指“艾灸”，两者合称 acupuncture and moxibustion。'
        },
        {
          id: 'acupoints',
          zh: '按揉穴位',
          en: 'pressing and rubbing acupoints',
          zhMark: 'yellow',
          enMark: 'yellow',
          sentence: 4,
          hintEn: '以 p 开头；穴位 = acupoint',
          hintZh: '首字：按',
          acceptEn: ['pressing and rubbing acupoints', 'pressing and kneading acupoints', 'acupressure'],
          termAcceptEn: ['pressing and rubbing acupoints', 'pressing and kneading acupoints', 'acupressure', 'acupoint massage'],
          acceptZh: ['按揉穴位', '按摩穴位', '穴位按揉', '穴位按压'],
          distractorsEn: ['inserting needles into acupoints', 'applying moxa to acupoints', 'applying cups to the skin'],
          distractorsZh: ['针刺穴位', '艾灸穴位', '在皮肤上拔罐'],
          note: '穴位 = acupoint；按揉穴位更简洁的专业说法是 acupressure。'
        },
        {
          id: 'cupping',
          zh: '拔火罐',
          en: 'cupping therapy',
          zhMark: 'yellow',
          enMark: 'yellow',
          sentence: 4,
          hintEn: '以 c 开头；拔火罐',
          hintZh: '首字：拔',
          acceptEn: ['cupping therapy', 'cupping'],
          termAcceptEn: ['cupping therapy', 'cupping'],
          acceptZh: ['拔火罐', '拔罐', '火罐疗法'],
          distractorsEn: ['acupuncture', 'moxibustion', 'gua sha (scraping therapy)'],
          distractorsZh: ['针灸', '艾灸', '刮痧'],
          note: '拔火罐 = cupping therapy，也可说 fire cupping；cupping 指“拔罐”。'
        },
        {
          id: 'holistic',
          zh: '整体的；整体疗法',
          en: 'holistic',
          zhMark: null,
          enMark: 'red',
          sentence: 6,
          hintEn: '以 h 开头；整体的',
          hintZh: '首字：整',
          acceptEn: ['holistic'],
          termAcceptEn: ['holistic'],
          acceptZh: ['整体的', '整体', '整体观的'],
          distractorsEn: ['partial', 'symptomatic', 'isolated'],
          distractorsZh: ['局部的', '对症的', '孤立的'],
          note: '整体的、整体观的；holistic approach 整体疗法 / 整体思路。'
        },
        {
          id: 'integrated',
          zh: '中西医结合治疗方式',
          en: 'integrated treatment model',
          zhMark: 'yellow',
          enMark: 'yellow',
          sentence: 7,
          hintEn: '以 i 开头；中西医结合',
          hintZh: '首字：中',
          acceptEn: ['integrated treatment model', 'integrative treatment model'],
          termAcceptEn: ['integrated treatment model', 'integrative treatment model', 'integrative medicine model'],
          acceptZh: ['中西医结合治疗方式', '中西医结合治疗模式', '中西医结合', '中西医结合疗法'],
          distractorsEn: ['single treatment model', 'traditional treatment model', 'external treatment model'],
          distractorsZh: ['单一治疗模式', '传统治疗模式', '外治疗法模式'],
          note: '中西医结合常用 integrated / integrative medicine；integrated treatment model 是本文译法，更常说 integrative treatment model。'
        }
      ]
    }
  ],
  roadmap: [
    { no: 2, titleZh: '心脏与心血管健康', titleEn: 'The Heart and Cardiovascular Health' },
    { no: 3, titleZh: '消化系统与脾胃', titleEn: 'The Digestive System' },
    { no: 4, titleZh: '呼吸系统与哮喘', titleEn: 'Respiratory Diseases and Asthma' },
    { no: 5, titleZh: '内分泌系统', titleEn: 'The Endocrine System' },
    { no: 6, titleZh: '腰椎间盘突出', titleEn: 'Herniated Disc' },
    { no: 7, titleZh: '月经周期与辅助生殖', titleEn: 'Menstrual Cycle and IVF' }
  ]
};
