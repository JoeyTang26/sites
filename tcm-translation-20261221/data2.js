/* Unit 2–Unit 7：文本与黄/红标注来自《翻译.docx》 */
(() => {
  const units = [
    {
      id: "u2",
      no: 2,
      enabled: true,
      titleZh: "心脏与心血管健康",
      titleEn: "The Heart and Cardiovascular Health",
      summary: "心脏与情绪 · 气血与整体观",
      sentences: [
        {
          zh: "在中医看来，心脏不仅仅是负责血液流动的器官，更与人的情绪和精神状态密切相关。",
          zhHtml: "在中医看来，心脏不仅仅是负责血液流动的器官，更与人的情绪和精神状态密切相关。",
          en: "In TCM, the heart is not only seen as the organ responsible for blood flow, but also as being closely related to a person's emotions and mental state.",
          template: "In TCM, the heart is not only seen as the organ responsible for blood flow, but also as being {{closely}} related to a person's emotions and mental state."
        },
        {
          zh: "中医认为，心血管疾病的发生往往不是单一原因造成的。",
          zhHtml: "中医认为，心血管疾病的发生往往不是单一原因造成的。",
          en: "According to TCM, cardiovascular disorders are often not caused by a single factor.",
          template: "According to TCM, {{cardiovascular}} are often not caused by a single factor."
        },
        {
          zh: "长期的情绪波动、过度劳累、不规律的作息以及不健康的饮食习惯，都可能导致人体内的气血运行失调，从而影响心脏的正常功能。",
          zhHtml: "长期的<mark class=\"hl hl-yellow\">情绪波动</mark>、<mark class=\"hl hl-yellow\">过度劳累</mark>、<mark class=\"hl hl-yellow\">不规律的作息</mark>以及不健康的饮食习惯，都可能导致人体内的<mark class=\"hl hl-yellow\">气血运行失调</mark>，从而影响心脏的正常功能。",
          en: "Long-term emotional ups and downs, overwork, irregular daily routines, and unhealthy eating habits can all disrupt the flow of energy and blood in the body, thereby affecting the normal function of the heart.",
          template: "Long-term {{emotion}}, {{overwork}}, {{routine}}, and unhealthy eating habits can all disrupt {{qiBlood}}, {{thereby}} affecting the normal function of the heart."
        },
        {
          zh: "与现代医学不同，中医在调理心血管疾病时，不仅关注心脏本身，更注重整个人体的平衡。",
          zhHtml: "与现代医学不同，中医在<mark class=\"hl hl-yellow\">调理</mark>心血管疾病时，不仅关注心脏本身，更注重整个人体的平衡。",
          en: "Unlike modern medicine, TCM focuses not only on the heart itself when addressing cardiovascular disorders, but also on the overall balance of the whole body.",
          template: "Unlike modern medicine, TCM focuses not only on the heart itself when {{addressing}} cardiovascular disorders, but also on the overall balance of the whole body."
        },
        {
          zh: "例如，通过调整饮食、规律作息、适度运动以及保持情绪稳定，可以帮助改善心脏的健康状况。",
          zhHtml: "例如，通过调整饮食、规律作息、适度运动以及保持情绪稳定，可以帮助改善心脏的健康状况。",
          en: "For example, adjusting one's diet, maintaining a regular daily routine, exercising moderately, and keeping emotions stable can all help improve heart health.",
          template: "For example, adjusting one's diet, maintaining a regular daily routine, exercising moderately, and keeping emotions stable can all help improve heart health."
        },
        {
          zh: "针灸和中药也常被用来辅助调理，目的是恢复身体内在的和谐。",
          zhHtml: "针灸和中药也常被用来<mark class=\"hl hl-yellow\">辅助调理</mark>，目的是恢复身体内在的和谐。",
          en: "Acupuncture and herbal medicine are also commonly used as supportive treatments, with the goal of restoring the body's inner harmony.",
          template: "Acupuncture and herbal medicine are also {{commonly}} used as {{supportive}}, with the goal of restoring the body's inner harmony."
        },
        {
          zh: "许多人发现，将中医的整体调理方法与现代医学的治疗手段相结合，往往能够取得更好的效果。",
          zhHtml: "许多人发现，将中医的整体调理方法与现代医学的治疗手段相结合，往往能够取得更好的效果。",
          en: "Many people have found that combining TCM's holistic approach with modern medical treatments often leads to better results.",
          template: "Many people have found that combining TCM's holistic approach with modern medical treatments often leads to better results."
        }
      ],
      terms: [
        {
          id: "closely",
          zh: "密切地",
          en: "closely",
          zhMark: null,
          enMark: "red",
          sentence: 0,
          acceptEn: ["closely"],
          termAcceptEn: ["closely", "close"],
          distractorsEn: ["hardly", "weakly", "rarely"],
          note: "closely related to 是固定搭配，表示“密切相关”；closely 比 very 更准确。"
        },
        {
          id: "cardiovascular",
          zh: "心血管疾病",
          en: "cardiovascular disorders",
          zhMark: null,
          enMark: "red",
          sentence: 1,
          acceptEn: ["cardiovascular disorders", "cardiovascular diseases"],
          distractorsEn: ["cardiovascular treatments", "heart functions", "blood circulation problems"],
          note: "cardiovascular disorders 心血管疾病；比 cardiovascular diseases 更常用于医学语境。"
        },
        {
          id: "emotion",
          zh: "情绪波动",
          en: "emotional ups and downs",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 2,
          acceptEn: ["emotional ups and downs", "emotional fluctuations"],
          distractorsEn: ["emotional stability", "mental alertness", "physical digestion"],
          note: "emotional ups and downs 情绪起伏；更正式也可说 emotional fluctuations（见 U3）。"
        },
        {
          id: "overwork",
          zh: "过度劳累",
          en: "overwork",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 2,
          acceptEn: ["overwork"],
          distractorsEn: ["overeating", "under-eating", "oversleeping"],
          note: "overwork 过度劳累，既可作名词，也可作动词。"
        },
        {
          id: "routine",
          zh: "不规律的作息",
          en: "irregular daily routines",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 2,
          acceptEn: ["irregular daily routines", "irregular daily routine"],
          distractorsEn: ["regular daily routines", "irregular eating habits", "fixed working hours"],
          note: "irregular daily routines 不规律的作息；routine 指日常作息安排。"
        },
        {
          id: "qiBlood",
          zh: "气血运行失调",
          en: "the flow of energy and blood in the body",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 2,
          acceptEn: ["the flow of energy and blood in the body", "the flow of qi and blood in the body", "the circulation of qi and blood", "the circulation of energy and blood"],
          distractorsEn: ["the balance of yin and yang", "the function of the heart", "the flow of blood and oxygen"],
          note: "中文是“气血运行失调”；文中用 energy 解释“气”。专业术语更常说 the flow of qi and blood。"
        },
        {
          id: "thereby",
          zh: "从而",
          en: "thereby",
          zhMark: null,
          enMark: "red",
          sentence: 2,
          acceptEn: ["thereby", "thus", "therefore"],
          distractorsEn: ["however", "meanwhile", "moreover"],
          note: "thereby affecting 由此影响，用来连接因果关系，译文很顺。"
        },
        {
          id: "addressing",
          zh: "调理",
          en: "addressing",
          zhMark: "yellow",
          enMark: "red",
          sentence: 3,
          acceptEn: ["addressing", "regulating"],
          distractorsEn: ["avoiding", "ignoring", "describing"],
          note: "address 在这里不是“地址”，而是“处理、应对”；文中“调理”偏诊疗处理。"
        },
        {
          id: "commonly",
          zh: "通常",
          en: "commonly",
          zhMark: null,
          enMark: "red",
          sentence: 5,
          acceptEn: ["commonly", "usually", "often"],
          distractorsEn: ["rarely", "never", "seldom"],
          note: "commonly used as 常被用作……。"
        },
        {
          id: "supportive",
          zh: "辅助调理",
          en: "supportive treatments",
          zhMark: "yellow",
          enMark: "red",
          sentence: 5,
          acceptEn: ["supportive treatments", "adjunctive treatments", "supportive therapy"],
          distractorsEn: ["surgical treatments", "single treatments", "alternative diagnoses"],
          note: "supportive treatments 辅助治疗/支持性治疗，对应“辅助调理”。"
        }
      ]
    },
    {
      id: "u3",
      no: 3,
      enabled: true,
      titleZh: "消化系统与脾胃",
      titleEn: "The Digestive System",
      summary: "脾胃 · 情绪与消化 · 整体调节",
      sentences: [
        {
          zh: "中医不仅针对消化道症状本身，更注重通过饮食调理、中药和针灸恢复消化系统的整体平衡。",
          zhHtml: "中医不仅针对<mark class=\"hl hl-yellow\">消化道症状本身</mark>，更注重通过<mark class=\"hl hl-red\">饮食调理</mark>、中药和针灸<mark class=\"hl hl-red\">恢复</mark>消化系统的整体平衡。",
          en: "In TCM, treatment focuses not only on the digestive symptoms but also on restoring the overall balance of the digestive system through dietary adjustments, herbal medicine, and acupuncture.",
          template: "In TCM, treatment focuses not only on the {{digestive}} but also on {{restoring}} the overall balance of the digestive system through {{dietary}}, herbal medicine, and acupuncture."
        },
        {
          zh: "在治疗肠易激综合征等消化系统疾病时，中医会综合考虑患者的饮食习惯、情绪状态和生活方式。",
          zhHtml: "在治疗<mark class=\"hl hl-yellow\">肠易激综合征</mark>等消化系统疾病时，中医会综合考虑患者的饮食习惯、情绪状态和生活方式。",
          en: "When treating digestive disorders such as irritable bowel syndrome (IBS), TCM takes into account the patient's food habits, emotional state, and lifestyle.",
          template: "When treating digestive disorders such as {{IBS}}, TCM takes into account the patient's food habits, emotional state, and lifestyle."
        },
        {
          zh: "中医认为，情绪波动如焦虑或愤怒可能扰乱消化功能，因此治疗时需兼顾身心调节。",
          zhHtml: "中医认为，<mark class=\"hl hl-yellow\">情绪波动</mark>如焦虑或愤怒可能扰乱消化功能，因此治疗时需<mark class=\"hl hl-yellow\">兼顾</mark>身心调节。",
          en: "According to TCM, emotional fluctuations such as anxiety or anger may disrupt digestive function, so treatment needs to address both the body and the mind.",
          template: "According to TCM, {{emotional}} such as anxiety or anger may disrupt digestive function, so treatment needs to {{address}} both the body and the mind."
        },
        {
          zh: "这种整体疗法强调“脾胃为后天之本”的理念，认为消化系统的健康直接影响全身机能。",
          zhHtml: "这种整体疗法强调“<mark class=\"hl hl-yellow\">脾胃为后天之本</mark>”的理念，认为消化系统的健康直接影响全身机能。",
          en: "This holistic approach emphasizes the concept that the “spleen and stomach are the foundation of acquired health,” meaning that the health of the digestive system directly affects overall bodily functions.",
          template: "This holistic approach emphasizes the concept that the “{{spleenFoundation}},” meaning that the health of the digestive system directly affects overall bodily functions."
        },
        {
          zh: "通过调和脾胃、疏肝理气，中医旨在从根本上改善消化问题，而非仅缓解表面症状。",
          zhHtml: "通过<mark class=\"hl hl-yellow\">调和脾胃、疏肝理气</mark>，中医<mark class=\"hl hl-red\">旨在</mark>从根本上改善消化问题，而非仅缓解表面症状。",
          en: "By harmonizing the spleen and stomach and soothing the liver to regulate qi, TCM aims to fundamentally improve digestive issues, rather than merely relieving surface symptoms.",
          template: "By {{harmonize}} and {{soothe}}, TCM {{aims}} improve digestive issues, rather than merely relieving surface symptoms."
        }
      ],
      terms: [
        {
          id: "digestive",
          zh: "消化道症状本身",
          en: "digestive symptoms",
          zhMark: "yellow",
          enMark: "red",
          sentence: 0,
          acceptEn: ["digestive symptoms"],
          distractorsEn: ["digestive disorders", "surface symptoms", "general weakness"],
          note: "中文“消化道症状本身”，英文直接用 the digestive symptoms。"
        },
        {
          id: "restoring",
          zh: "恢复",
          en: "restoring",
          zhMark: "red",
          enMark: "red",
          sentence: 0,
          acceptEn: ["restoring", "restoration"],
          distractorsEn: ["relieving", "replacing", "concealing"],
          note: "restoring the overall balance 恢复整体平衡；restore 更常与 balance 搭配。"
        },
        {
          id: "dietary",
          zh: "饮食调理",
          en: "dietary adjustments",
          zhMark: "red",
          enMark: "red",
          sentence: 0,
          acceptEn: ["dietary adjustments", "dietary modification", "dietary therapy"],
          distractorsEn: ["acupuncture treatments", "surgical procedures", "blood tests"],
          note: "dietary adjustments 饮食调理；adjustment 是“调整”，更贴合原文。"
        },
        {
          id: "IBS",
          zh: "肠易激综合征",
          en: "irritable bowel syndrome (IBS)",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 1,
          acceptEn: ["irritable bowel syndrome (IBS)", "irritable bowel syndrome"],
          distractorsEn: ["inflammatory bowel disease (IBD)", "peptic ulcer disease", "gastroesophageal reflux disease (GERD)"],
          note: "肠易激综合征缩写为 IBS；不要与 IBD（炎症性肠病）混淆。"
        },
        {
          id: "emotional",
          zh: "情绪波动",
          en: "emotional fluctuations",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 2,
          acceptEn: ["emotional fluctuations", "emotional ups and downs"],
          distractorsEn: ["emotional stability", "physical fatigue", "dietary changes"],
          note: "emotional fluctuations 情绪波动；U2 中的 emotional ups and downs 更口语些。"
        },
        {
          id: "address",
          zh: "兼顾",
          en: "address",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 2,
          acceptEn: ["address", "manage"],
          distractorsEn: ["ignore", "prevent", "divide"],
          note: "address both the body and the mind 兼顾身心；address 有“处理、应对”义。"
        },
        {
          id: "spleenFoundation",
          zh: "脾胃为后天之本",
          en: "spleen and stomach are the foundation of acquired health",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 3,
          acceptEn: ["spleen and stomach are the foundation of acquired health"],
          termAcceptEn: ["spleen and stomach are the foundation of acquired health", "the spleen and stomach are the foundation of acquired health", "the spleen and stomach are the foundation of acquired constitution"],
          distractorsEn: ["the heart and lungs are the foundation of blood circulation", "the liver and kidneys are the source of congenital essence", "the spleen and stomach are the source of emotional stability"],
          note: "“后天之本”更标准的译法可用 the foundation of acquired constitution；参考译文用 acquired health，容易理解。"
        },
        {
          id: "harmonize",
          zh: "调和脾胃",
          en: "harmonizing the spleen and stomach",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 4,
          acceptEn: ["harmonizing the spleen and stomach"],
          distractorsEn: ["tonifying the kidney", "clearing heat", "soothing the liver"],
          note: "调和脾胃；harmonize the spleen and stomach。"
        },
        {
          id: "soothe",
          zh: "疏肝理气",
          en: "soothing the liver to regulate qi",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 4,
          acceptEn: ["soothing the liver to regulate qi", "soothing the liver and regulating qi"],
          distractorsEn: ["tonifying the kidney", "harmonizing the stomach", "clearing heat from the lungs"],
          note: "疏肝理气；soothing the liver to regulate qi，soothe 对应“疏”。"
        },
        {
          id: "aims",
          zh: "旨在",
          en: "aims to fundamentally",
          zhMark: "red",
          enMark: "red",
          sentence: 4,
          acceptEn: ["aims to fundamentally", "aims to"],
          distractorsEn: ["fails to", "refuses to", "tends to avoid"],
          note: "aims to fundamentally improve 旨在从根本上改善；fundamentally 对应“从根本上”。"
        }
      ]
    },
    {
      id: "u4",
      no: 4,
      enabled: true,
      titleZh: "呼吸系统与哮喘",
      titleEn: "Respiratory Diseases and Asthma",
      summary: "整体管理 · 肺气与预防",
      sentences: [
        {
          zh: "中医采用整体、多维度的方法来管理哮喘等呼吸系统疾病。",
          zhHtml: "中医采用整体、<mark class=\"hl hl-yellow\">多维度</mark>的方法来管理哮喘等呼吸系统疾病。",
          en: "TCM adopts a holistic, multi-dimensional approach to managing respiratory diseases such as asthma.",
          template: "TCM {{adopts}} a holistic, {{multiDim}} approach to managing respiratory diseases such as asthma."
        },
        {
          zh: "与仅仅缓解表面症状不同，中医旨在解决疾病的根本原因，同时提供治疗与预防保健。",
          zhHtml: "与仅仅缓解表面症状不同，中医旨在解决疾病的根本原因，同时提供治疗与<mark class=\"hl hl-yellow\">预防保健</mark>。",
          en: "Rather than merely alleviating surface-level symptoms, TCM aims to address the root causes of the disease while providing both treatment and preventive care.",
          template: "{{ratherThan}} merely alleviating {{surface}}, TCM aims to address the root causes of the disease while providing both treatment and {{preventive}}."
        },
        {
          zh: "在中医理论中，肺对于管理支持身体运转的“气”至关重要。",
          zhHtml: "在中医理论中，肺对于管理<mark class=\"hl hl-yellow\">支持身体运转</mark>的“气”至关重要。",
          en: "In TCM theory, the lungs play a vital role in managing “qi” that sustains bodily functions.",
          template: "In TCM theory, the lungs play a vital role in managing “qi” that {{sustains}}."
        },
        {
          zh: "呼吸道疾病通常由肺气虚弱或外邪入侵引起。",
          zhHtml: "呼吸道疾病通常由<mark class=\"hl hl-yellow\">肺气虚弱或外邪入侵</mark>引起。",
          en: "Respiratory conditions are often attributed to lung qi deficiency or the invasion of external pathogens.",
          template: "Respiratory conditions are often {{attributed}} {{lungQi}} or {{externalPathogens}}."
        },
        {
          zh: "针灸和中药是中医治疗的两大核心。",
          zhHtml: "针灸和中药是中医治疗的两大核心。",
          en: "Acupuncture and Chinese herbal medicine are two core components of TCM treatment.",
          template: "Acupuncture and Chinese herbal medicine are two {{core}} of TCM treatment."
        },
        {
          zh: "针灸有助于调节气的流动并减轻炎症；而中草药方剂则根据患者个体差异进行调配，旨在化痰止咳并恢复免疫功能。",
          zhHtml: "针灸有助于调节气的流动并减轻炎症；而<mark class=\"hl hl-yellow\">中草药方剂</mark>则根据患者个体差异进行调配，旨在<mark class=\"hl hl-yellow\">化痰止咳</mark>并恢复免疫功能。",
          en: "Acupuncture helps regulate the flow of qi and reduce inflammation, while Chinese herbal formulas are tailored to individual differences of patients, aiming to resolve phlegm, relieve coughing, and restore immune function.",
          template: "Acupuncture helps regulate the flow of qi and reduce inflammation, while {{herbalFormulas}} are {{tailored}} to individual differences of patients, aiming to {{resolvePhlegm}}, {{relieveCoughing}}, and restore immune function."
        },
        {
          zh: "此外，中医强调个性化护理，它能够与西医安全地结合使用，从而达到最佳的治疗效果。",
          zhHtml: "此外，中医强调个性化护理，它能够与西医安全地结合使用，从而达到最佳的治疗效果。",
          en: "Furthermore, TCM emphasizes personalized care and can be safely integrated with Western medicine to achieve optimal therapeutic outcomes.",
          template: "Furthermore, TCM emphasizes personalized care and can be safely integrated with Western medicine to achieve {{optimal}} therapeutic outcomes."
        }
      ],
      terms: [
        {
          id: "adopts",
          zh: "采用",
          en: "adopts",
          zhMark: null,
          enMark: "red",
          sentence: 0,
          acceptEn: ["adopts", "uses", "takes"],
          distractorsEn: ["rejects", "avoids", "ignores"],
          note: "adopts an approach 采用一种方法；adopt 比 use 更书面。"
        },
        {
          id: "multiDim",
          zh: "多维度",
          en: "multi-dimensional",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 0,
          acceptEn: ["multi-dimensional", "multidimensional"],
          distractorsEn: ["single-dimensional", "one-directional", "dualistic"],
          note: "多维度 = multi-dimensional；文中与 holistic 连用，强调从多个层面管理疾病。"
        },
        {
          id: "ratherThan",
          zh: "而非",
          en: "Rather than",
          zhMark: null,
          enMark: "red",
          sentence: 1,
          acceptEn: ["Rather than", "Instead of"],
          distractorsEn: ["Because of", "In addition to", "Due to"],
          note: "Rather than 强调“而不是”；后面可接动名词，句首大写。"
        },
        {
          id: "surface",
          zh: "表面症状",
          en: "surface-level symptoms",
          zhMark: null,
          enMark: "yellow",
          sentence: 1,
          acceptEn: ["surface-level symptoms", "surface symptoms"],
          distractorsEn: ["root causes", "underlying diseases", "internal organs"],
          note: "表面症状 = surface-level symptoms；与后面的 root causes 形成对照。"
        },
        {
          id: "preventive",
          zh: "预防保健",
          en: "preventive care",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 1,
          acceptEn: ["preventive care", "preventive healthcare", "preventative care"],
          distractorsEn: ["emergency treatment", "surgical intervention", "palliative care"],
          note: "预防保健 = preventive care；也可以说 preventive healthcare。"
        },
        {
          id: "sustains",
          zh: "支持身体运转",
          en: "sustains bodily functions",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 2,
          acceptEn: ["sustains bodily functions", "maintains bodily functions"],
          distractorsEn: ["weakens bodily functions", "slows down metabolism", "controls body temperature"],
          note: "sustain bodily functions 支持身体正常运转；sustain 强调“维持、支撑”。"
        },
        {
          id: "attributed",
          zh: "归因于",
          en: "attributed to",
          zhMark: null,
          enMark: "red",
          sentence: 3,
          acceptEn: ["attributed to", "caused by"],
          distractorsEn: ["compared with", "protected from", "separated from"],
          note: "be attributed to 归因于……；常用于说明病因或原因。"
        },
        {
          id: "lungQi",
          zh: "肺气虚弱",
          en: "lung qi deficiency",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 3,
          acceptEn: ["lung qi deficiency", "deficiency of lung qi"],
          distractorsEn: ["kidney yin deficiency", "liver blood deficiency", "spleen qi deficiency"],
          note: "肺气虚弱 = lung qi deficiency；注意 qi 不要写成 qi 的复数。"
        },
        {
          id: "externalPathogens",
          zh: "外邪入侵",
          en: "the invasion of external pathogens",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 3,
          acceptEn: ["the invasion of external pathogens", "invasion of external pathogenic factors"],
          distractorsEn: ["the decline of kidney yang", "the stagnation of blood", "the deficiency of stomach qi"],
          note: "外邪入侵 = the invasion of external pathogens；pathogen 是“病邪/病原体”。"
        },
        {
          id: "core",
          zh: "核心",
          en: "core components",
          zhMark: null,
          enMark: "yellow",
          sentence: 4,
          acceptEn: ["core components", "core parts"],
          distractorsEn: ["minor symptoms", "external causes", "side effects"],
          note: "中文“两大核心”，英文用 two core components；core component 是核心组成部分。"
        },
        {
          id: "herbalFormulas",
          zh: "中草药方剂",
          en: "Chinese herbal formulas",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 5,
          acceptEn: ["Chinese herbal formulas", "Chinese herbal formulae", "Chinese herbal medicine formulas"],
          distractorsEn: ["Western medicines", "acupuncture needles", "surgical procedures"],
          note: "中草药方剂 = Chinese herbal formulas / formulae；formula 指方剂。"
        },
        {
          id: "tailored",
          zh: "调配",
          en: "tailored",
          zhMark: null,
          enMark: "red",
          sentence: 5,
          acceptEn: ["tailored", "customized", "adjusted"],
          distractorsEn: ["standardized", "ignored", "limited"],
          note: "be tailored to 根据……调配/量身定制；比 adjusted 更强调个体化。"
        },
        {
          id: "resolvePhlegm",
          zh: "化痰",
          en: "resolve phlegm",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 5,
          acceptEn: ["resolve phlegm", "resolve the phlegm"],
          distractorsEn: ["clear heat", "nourish blood", "dispel wind"],
          note: "化痰 = resolve phlegm；phlegm 是“痰”。"
        },
        {
          id: "relieveCoughing",
          zh: "止咳",
          en: "relieve coughing",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 5,
          acceptEn: ["relieve coughing", "relieve cough", "stop coughing"],
          distractorsEn: ["induce vomiting", "increase appetite", "reduce fever"],
          note: "止咳 = relieve coughing；更简洁也可说 relieve cough。"
        },
        {
          id: "optimal",
          zh: "最佳",
          en: "optimal",
          zhMark: null,
          enMark: "red",
          sentence: 6,
          acceptEn: ["optimal", "best"],
          distractorsEn: ["minimal", "partial", "temporary"],
          note: "optimal therapeutic outcomes 最佳治疗效果；optimal 比 best 更书面。"
        }
      ]
    },
    {
      id: "u5",
      no: 5,
      enabled: true,
      titleZh: "内分泌系统",
      titleEn: "The Endocrine System",
      summary: "整体观念 · 辨证论治 · 平衡机制",
      sentences: [
        {
          zh: "中医对内分泌系统疾病的理解与诊疗，强调整体观念和辨证论治，认为其病机并非局限于单一腺体的功能异常，而是多脏腑协同失调、气血阴阳失衡、经络气机运行不畅的综合结果。",
          zhHtml: "中医对内分泌系统疾病的理解与诊疗，强调整体观念和<mark class=\"hl hl-yellow\">辨证论治</mark>，认为其病机并非<mark class=\"hl hl-yellow\">局限于单一腺体的功能异常</mark>，而是<mark class=\"hl hl-yellow\">多脏腑协同失调、气血阴阳失衡、经络气机运行不畅</mark>的综合<mark class=\"hl hl-red\">结果</mark>。",
          en: "In the framework of TCM, the understanding and treatment of endocrine system disorders are grounded in the holistic perspective and pattern differentiation, with the pathogenesis viewed not as a dysfunction confined to a single gland, but rather as a comprehensive derangement involving multiple organs in disharmony, imbalances in qi, blood, yin and yang, and stagnation or disruption in the movement of qi through the meridians.",
          template: "{{inFramework}} of TCM, the understanding and treatment of endocrine system disorders are {{grounded}} in the holistic perspective and {{patternDiff}}, with the {{pathogenesis}} viewed not as a {{dysfunction}}, but rather as a {{derangement}} involving {{multiOrgans}}, {{imbalances}}, and {{stagnation}}."
        },
        {
          zh: "因此，中医不针对激素本身进行替代或阻断，而是通过调理全身功能状态，恢复机体内在的平衡机制。",
          zhHtml: "因此，中医不针对激素本身进行替代或阻断，而是通过<mark class=\"hl hl-yellow\">调理</mark>全身功能状态，恢复机体<mark class=\"hl hl-red\">内在的</mark><mark class=\"hl hl-yellow\">平衡机制</mark>。",
          en: "Consequently, rather than seeking to directly replace or block specific hormones, TCM aims to restore the body's intrinsic homeostatic mechanisms by regulating the overall functional state of the organism.",
          template: "Consequently, rather than seeking to directly replace or block specific hormones, TCM aims to restore the body's {{intrinsic}} {{homeostatic}} by {{regulating}} the overall functional state of the organism."
        },
        {
          zh: "临床上，采用中药内服、针灸、推拿、饮食调养及作息调整等多种手段，因人制宜，因时制宜，以恢复阴阳自和、气血条达之态。",
          zhHtml: "临床上，采用<mark class=\"hl hl-yellow\">中药内服</mark>、针灸、<mark class=\"hl hl-yellow\">推拿</mark>、饮食调养及作息调整等多种手段，<mark class=\"hl hl-yellow\">因人制宜</mark>，<mark class=\"hl hl-yellow\">因时制宜</mark>，以恢复<mark class=\"hl hl-yellow\">阴阳自和、气血条达</mark>之态。",
          en: "Clinically, this is achieved through a range of interventions—including oral herbal decoctions, acupuncture, tuina (therapeutic massage), dietary therapy, and lifestyle modifications—all tailored to the individual's constitution and the seasonal context, with the ultimate goal of reinstating the natural equilibrium of yin and yang and ensuring the smooth, unobstructed flow of qi and blood.",
          template: "Clinically, this is achieved through a range of interventions—including {{oralDecoctions}}, acupuncture, {{tuina}}, dietary therapy, and lifestyle modifications—all {{tailoredContext}}, with the ultimate goal of {{reinstating}}."
        }
      ],
      terms: [
        {
          id: "inFramework",
          zh: "在……框架下",
          en: "In the framework",
          zhMark: null,
          enMark: "red",
          sentence: 0,
          acceptEn: ["In the framework", "Within the framework"],
          distractorsEn: ["Outside the scope", "In contrast to", "At the end of"],
          note: "In the framework of TCM 在中医框架下；framework 强调理论体系。"
        },
        {
          id: "grounded",
          zh: "立足于",
          en: "grounded",
          zhMark: null,
          enMark: "red",
          sentence: 0,
          acceptEn: ["grounded", "based"],
          distractorsEn: ["compared", "separated", "opposed"],
          note: "are grounded in 立足于/建立在……基础之上，比 is based on 更学术。"
        },
        {
          id: "patternDiff",
          zh: "辨证论治",
          en: "pattern differentiation",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 0,
          acceptEn: ["pattern differentiation", "pattern identification", "syndrome differentiation", "pattern differentiation and treatment"],
          distractorsEn: ["symptom relief", "blood circulation", "immune regulation"],
          note: "辨证论治；英文 pattern differentiation 偏重“辨证”，完整也可说 pattern differentiation and treatment。"
        },
        {
          id: "pathogenesis",
          zh: "病机",
          en: "pathogenesis",
          zhMark: null,
          enMark: "yellow",
          sentence: 0,
          acceptEn: ["pathogenesis", "disease mechanism"],
          distractorsEn: ["prognosis", "diagnosis", "treatment principle"],
          note: "病机 = pathogenesis；指疾病发生发展的机理。"
        },
        {
          id: "dysfunction",
          zh: "局限于单一腺体的功能异常",
          en: "dysfunction confined to a single gland",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 0,
          acceptEn: ["dysfunction confined to a single gland", "a dysfunction confined to a single gland"],
          distractorsEn: ["dysfunction of multiple organs", "deficiency of kidney qi", "imbalance of yin and yang"],
          note: "dysfunction confined to a single gland 局限于单一腺体的功能异常；confined to 是“局限于”。"
        },
        {
          id: "derangement",
          zh: "综合结果",
          en: "comprehensive derangement",
          zhMark: "red",
          enMark: "red",
          sentence: 0,
          acceptEn: ["comprehensive derangement", "derangement"],
          distractorsEn: ["comprehensive recovery", "simple diagnosis", "single symptom"],
          note: "derangement 强调失衡、紊乱；文中“综合结果”译为 comprehensive derangement，更中性的说法是 disorder / imbalance。"
        },
        {
          id: "multiOrgans",
          zh: "多脏腑协同失调",
          en: "multiple organs in disharmony",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 0,
          acceptEn: ["multiple organs in disharmony", "multiple organs in disorder"],
          distractorsEn: ["a single organ dysfunction", "multiple organs in harmony", "blood stasis in the meridians"],
          note: "多脏腑协同失调 = multiple organs in disharmony；disharmony 是中医英语里常用的“失调”。"
        },
        {
          id: "imbalances",
          zh: "气血阴阳失衡",
          en: "imbalances in qi, blood, yin and yang",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 0,
          acceptEn: ["imbalances in qi, blood, yin and yang", "imbalance of qi, blood, yin and yang"],
          distractorsEn: ["abundance of qi and blood", "balance of yin and yang", "deficiency of kidney essence"],
          note: "气血阴阳失衡；imbalance in... 注意介词用 in。"
        },
        {
          id: "stagnation",
          zh: "经络气机运行不畅",
          en: "stagnation or disruption in the movement of qi through the meridians",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 0,
          acceptEn: ["stagnation or disruption in the movement of qi through the meridians", "stagnation or disruption in the flow of qi through the meridians"],
          distractorsEn: ["the smooth flow of qi through the meridians", "the deficiency of meridian qi", "the obstruction of blood vessels"],
          note: "经络气机运行不畅；stagnation/ disruption 都可表达“不畅”，meridian 是“经络”。"
        },
        {
          id: "intrinsic",
          zh: "内在的",
          en: "intrinsic",
          zhMark: "red",
          enMark: "red",
          sentence: 1,
          acceptEn: ["intrinsic", "internal"],
          distractorsEn: ["external", "acquired", "temporary"],
          note: "intrinsic 内在的、固有的；比 inner 更书面。"
        },
        {
          id: "homeostatic",
          zh: "平衡机制",
          en: "homeostatic mechanisms",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 1,
          acceptEn: ["homeostatic mechanisms", "homeostatic mechanism"],
          distractorsEn: ["defense mechanisms", "immune reactions", "hormonal replacement"],
          note: "平衡机制 = homeostatic mechanisms；homeostasis 是“稳态”。"
        },
        {
          id: "regulating",
          zh: "调理",
          en: "regulating",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 1,
          acceptEn: ["regulating", "adjusting"],
          distractorsEn: ["replacing", "blocking", "removing"],
          note: "调理全身功能状态 = regulating the overall functional state；regulate 强调调节。"
        },
        {
          id: "oralDecoctions",
          zh: "中药内服",
          en: "oral herbal decoctions",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 2,
          acceptEn: ["oral herbal decoctions", "oral herbal decoction", "oral Chinese herbal decoctions"],
          distractorsEn: ["injectable hormone therapy", "surgical removal", "external herbal plasters"],
          note: "中药内服 = oral herbal decoctions；decoction 指水煎剂。"
        },
        {
          id: "tuina",
          zh: "推拿",
          en: "tuina (therapeutic massage)",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 2,
          acceptEn: ["tuina (therapeutic massage)", "tuina", "therapeutic massage"],
          distractorsEn: ["cupping therapy", "acupuncture", "moxibustion"],
          note: "推拿 = tuina，也解释为 therapeutic massage；与 acupuncture、cupping 并列。"
        },
        {
          id: "tailoredContext",
          zh: "因人制宜、因时制宜",
          en: "tailored to the individual's constitution and the seasonal context",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 2,
          acceptEn: ["tailored to the individual's constitution and the seasonal context", "tailored to individual constitution and seasonal context"],
          distractorsEn: ["fixed for all patients regardless of season", "based only on age and weight", "chosen at random"],
          note: "因人制宜、因时制宜；constitution 是“体质”，seasonal context 是“时令环境”。"
        },
        {
          id: "reinstating",
          zh: "阴阳自和、气血条达",
          en: "reinstating the natural equilibrium of yin and yang and ensuring the smooth, unobstructed flow of qi and blood",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 2,
          acceptEn: ["reinstating the natural equilibrium of yin and yang and ensuring the smooth, unobstructed flow of qi and blood", "restoring the natural balance of yin and yang and ensuring the smooth flow of qi and blood"],
          distractorsEn: ["replacing hormones and blocking receptors", "removing yin and yang from the body", "suppressing the flow of qi and blood"],
          note: "阴阳自和、气血条达；reinstate 是“恢复、使复位”，smooth, unobstructed 均可表达“条达”。"
        }
      ]
    },
    {
      id: "u6",
      no: 6,
      enabled: true,
      titleZh: "腰椎间盘突出",
      titleEn: "Herniated Disc",
      summary: "补肾壮骨 · 活血化瘀 · 标本兼治",
      sentences: [
        {
          zh: "对于腰椎间盘突出症，中医师不仅专注于缓解疼痛，更致力于补肾壮骨、活血化瘀，并祛除寒湿或湿热等病邪。",
          zhHtml: "对于<mark class=\"hl hl-yellow\">腰椎间盘突出症</mark>，中医师不仅专注于缓解疼痛，更致力于<mark class=\"hl hl-yellow\">补肾壮骨、活血化瘀，并祛除寒湿或湿热等病邪</mark>。",
          en: "For herniated disc, TCM practitioners not only focus on relieving pain but also seek to tonify the kidney, invigorate blood circulation, and resolve dampness-cold or dampness-heat.",
          template: "For {{herniatedDisc}}, TCM practitioners not only focus on relieving pain but also seek to {{tonifyKidney}}, {{invigorateBlood}}, and {{resolveDampness}}."
        },
        {
          zh: "针灸、中药和推拿等疗法旨在强化腰部功能、减轻炎症并恢复整体平衡。",
          zhHtml: "针灸、中药和推拿等疗法旨在<mark class=\"hl hl-red\">强化腰部功能</mark>、减轻炎症并恢复整体平衡。",
          en: "Acupuncture, herbal medicine, and therapeutic massage are employed to strengthen the lower back, reduce inflammation, and restore overall balance.",
          template: "Acupuncture, herbal medicine, and therapeutic massage are employed to {{strengthenLowerBack}}, reduce inflammation, and restore overall balance."
        },
        {
          zh: "这种综合疗法凸显了肾、经络与肌肉骨骼健康之间的内在联系，体现了中医“标本兼治”的核心哲学。",
          zhHtml: "这种综合疗法凸显了<mark class=\"hl hl-yellow\">肾、经络与肌肉骨骼健康</mark>之间的<mark class=\"hl hl-red\">内在联系</mark>，体现了中医“<mark class=\"hl hl-yellow\">标本兼治</mark>”的核心哲学。",
          en: "This comprehensive method highlights the interconnectedness of the kidneys, meridians, and musculoskeletal health, embodying TCM's core philosophy of treating both the symptom and the root cause.",
          template: "This comprehensive method highlights the {{interconnectedness}} of the {{kidneysMeridians}}, {{embodying}} TCM's core philosophy of {{treatBoth}}."
        }
      ],
      terms: [
        {
          id: "herniatedDisc",
          zh: "腰椎间盘突出症",
          en: "herniated disc",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 0,
          acceptEn: ["herniated disc", "herniated discs", "lumbar disc herniation"],
          distractorsEn: ["lumbar sprain", "sciatica", "slipped shoulder"],
          note: "腰椎间盘突出症；更精确可说 lumbar disc herniation。参考译文 For herniated disc，更自然可说 For a herniated disc / For herniated discs。"
        },
        {
          id: "tonifyKidney",
          zh: "补肾壮骨",
          en: "tonify the kidney",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 0,
          acceptEn: ["tonify the kidney", "tonify the kidney and strengthen the bones", "strengthen the kidney and bones"],
          distractorsEn: ["nourish the liver", "clear heat", "invigorate blood"],
          note: "中医的“补”常用 tonify。参考译文只译到“补肾”，壮骨未明译；补全可说 tonify the kidney and strengthen the bones。"
        },
        {
          id: "invigorateBlood",
          zh: "活血化瘀",
          en: "invigorate blood circulation",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 0,
          acceptEn: ["invigorate blood circulation", "invigorate blood and resolve stasis", "promote blood circulation and remove blood stasis"],
          distractorsEn: ["tonify the kidney", "resolve phlegm", "warm the middle"],
          note: "活血化瘀；invigorate blood circulation 偏“活血”，化瘀更完整是 resolve stasis / remove blood stasis。"
        },
        {
          id: "resolveDampness",
          zh: "祛除寒湿或湿热",
          en: "resolve dampness-cold or dampness-heat",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 0,
          acceptEn: ["resolve dampness-cold or dampness-heat", "resolve cold-dampness or damp-heat", "dispel dampness-cold or dampness-heat"],
          distractorsEn: ["clear heat and nourish yin", "dispel wind and cold", "tonify qi and blood"],
          note: "祛除寒湿或湿热；更常见的语序是 cold-dampness、damp-heat，“等病邪”未明译。"
        },
        {
          id: "strengthenLowerBack",
          zh: "强化腰部功能",
          en: "strengthen the lower back",
          zhMark: "red",
          enMark: "red",
          sentence: 1,
          acceptEn: ["strengthen the lower back", "strengthen the lumbar region"],
          distractorsEn: ["relax the shoulders", "improve kidney function", "increase blood pressure"],
          note: "强化腰部功能 = strengthen the lower back；lower back 指下背部/腰部。"
        },
        {
          id: "interconnectedness",
          zh: "内在联系",
          en: "interconnectedness",
          zhMark: "red",
          enMark: "red",
          sentence: 2,
          acceptEn: ["interconnectedness", "interconnection"],
          distractorsEn: ["independence", "separation", "difference"],
          note: "内在联系 = interconnectedness；比 connection 更强调相互交织、彼此关联。"
        },
        {
          id: "kidneysMeridians",
          zh: "肾、经络与肌肉骨骼健康",
          en: "kidneys, meridians, and musculoskeletal health",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 2,
          acceptEn: ["kidneys, meridians, and musculoskeletal health"],
          termAcceptEn: ["kidneys, meridians, and musculoskeletal health", "the kidneys, meridians, and musculoskeletal health"],
          distractorsEn: ["kidneys, blood vessels, and nervous health", "spleen, stomach, and digestive health", "heart, lungs, and mental health"],
          note: "肾、经络与肌肉骨骼健康；musculoskeletal 是“肌肉骨骼的”。"
        },
        {
          id: "embodying",
          zh: "体现",
          en: "embodying",
          zhMark: null,
          enMark: "red",
          sentence: 2,
          acceptEn: ["embodying", "reflecting"],
          distractorsEn: ["hiding", "denying", "separating"],
          note: "embody 体现、具体呈现；这里用现在分词 embodying 连接主句。"
        },
        {
          id: "treatBoth",
          zh: "标本兼治",
          en: "treating both the symptom and the root cause",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 2,
          acceptEn: ["treating both the symptom and the root cause", "treating both the branch and the root", "treating both symptoms and root causes"],
          distractorsEn: ["treating only the root cause", "relieving surface symptoms", "preventing the disease entirely"],
          note: "标本兼治；中医里 标 = branch，本 = root；也可译 treating both the branch and the root。"
        }
      ]
    },
    {
      id: "u7",
      no: 7,
      enabled: true,
      titleZh: "月经周期与辅助生殖",
      titleEn: "Menstrual Cycle and IVF",
      summary: "分期 · 卵泡与黄体 · 子宫内膜容受性",
      sentences: [
        {
          zh: "中医将女性月经周期分为经后期、经间期、经前期、行经期四个阶段，对应“阴长→重阴转阳→阳长→重阳转阴”的动态变化。",
          zhHtml: "中医将<mark class=\"hl hl-yellow\">女性月经周期</mark>分为<mark class=\"hl hl-yellow\">经后期、经间期、经前期、行经期</mark>四个阶段，<mark class=\"hl hl-red\">对应</mark>“<mark class=\"hl hl-yellow\">阴长→重阴转阳→阳长→重阳转阴</mark>”的<mark class=\"hl hl-red\">动态变化</mark>。",
          en: "In TCM, the female menstrual cycle is divided into four phases: the post-menstrual phase, the inter-menstrual phase, the pre-menstrual phase, and the menstrual phase. These correspond to the dynamic sequence of “yin grows → yin reaches its peak and transforms into yang → yang grows → yang reaches its peak and transforms into yin.”",
          template: "In TCM, the {{femaleCycle}} is divided into four phases: the {{post}}, the {{inter}}, the {{pre}}, and the {{menstrual}}. These {{correspond}} to the {{dynamicSequence}} of “{{yinGrows}} → {{yinPeak}} → {{yangGrows}} → {{yangPeak}}.”"
        },
        {
          zh: "现代生殖医学证实，这种分期与卵泡发育、排卵、黄体形成等生理过程高度吻合。",
          zhHtml: "现代<mark class=\"hl hl-yellow\">生殖医学</mark>证实，这种分期与<mark class=\"hl hl-yellow\">卵泡发育、排卵、黄体形成</mark>等生理过程高度<mark class=\"hl hl-red\">吻合</mark>。",
          en: "Modern reproductive medicine has confirmed that this phased framework closely aligns with physiological processes such as follicular development, ovulation, and corpus luteum formation.",
          template: "Modern {{reproductiveMedicine}} has confirmed that this {{phasedFramework}} closely {{alignsWith}} physiological processes such as {{follicular}}, {{ovulation}}, and {{corpusLuteum}}."
        },
        {
          zh: "临床实践显示，在试管婴儿治疗周期中配合中药周期疗法，可提高子宫内膜容受性，胚胎着床率显著改善。",
          zhHtml: "临床实践显示，在<mark class=\"hl hl-yellow\">试管婴儿治疗周期</mark>中配合<mark class=\"hl hl-yellow\">中药周期疗法</mark>，可提高<mark class=\"hl hl-yellow\">子宫内膜容受性</mark>，<mark class=\"hl hl-yellow\">胚胎着床率</mark>显著改善。",
          en: "Clinical practice has shown that integrating TCM herbal therapy into the IVF treatment cycle can enhance endometrial receptivity and significantly improve the embryo implantation rate.",
          template: "Clinical practice has shown that integrating {{tcmTherapy}} into the {{ivfCycle}} can enhance {{endometrial}} and significantly improve the {{implantationRate}}."
        }
      ],
      terms: [
        {
          id: "femaleCycle",
          zh: "女性月经周期",
          en: "female menstrual cycle",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 0,
          acceptEn: ["female menstrual cycle"],
          termAcceptEn: ["female menstrual cycle", "the female menstrual cycle"],
          distractorsEn: ["female reproductive system", "menstrual blood volume", "ovarian cycle"],
          note: "女性月经周期 = female menstrual cycle；menstrual 来自 menstruation（月经）。"
        },
        {
          id: "post",
          zh: "经后期",
          en: "post-menstrual phase",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 0,
          acceptEn: ["post-menstrual phase", "postmenstrual phase"],
          distractorsEn: ["inter-menstrual phase", "pre-menstrual phase", "menstrual phase"],
          note: "经后期 = post-menstrual phase；post- 表示“之后”。"
        },
        {
          id: "inter",
          zh: "经间期",
          en: "inter-menstrual phase",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 0,
          acceptEn: ["inter-menstrual phase", "intermenstrual phase"],
          distractorsEn: ["post-menstrual phase", "pre-menstrual phase", "menstrual phase"],
          note: "经间期 = inter-menstrual phase；inter- 表示“之间”，通常对应排卵期前后。"
        },
        {
          id: "pre",
          zh: "经前期",
          en: "pre-menstrual phase",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 0,
          acceptEn: ["pre-menstrual phase", "premenstrual phase"],
          distractorsEn: ["post-menstrual phase", "inter-menstrual phase", "menstrual phase"],
          note: "经前期 = pre-menstrual phase；pre- 表示“之前”。"
        },
        {
          id: "menstrual",
          zh: "行经期",
          en: "menstrual phase",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 0,
          acceptEn: ["menstrual phase"],
          distractorsEn: ["post-menstrual phase", "inter-menstrual phase", "pre-menstrual phase"],
          note: "行经期 = menstrual phase；menstrual 就是“月经的”。"
        },
        {
          id: "correspond",
          zh: "对应",
          en: "correspond",
          zhMark: "red",
          enMark: "red",
          sentence: 0,
          acceptEn: ["correspond", "corresponds"],
          distractorsEn: ["compare", "contrast", "object"],
          note: "correspond to 对应；These correspond to... 注意主谓一致。"
        },
        {
          id: "dynamicSequence",
          zh: "动态变化",
          en: "dynamic sequence",
          zhMark: "red",
          enMark: "red",
          sentence: 0,
          acceptEn: ["dynamic sequence", "dynamic change", "dynamic process"],
          distractorsEn: ["static state", "single change", "fixed pattern"],
          note: "动态变化 = dynamic sequence；the dynamic sequence of... 后接名词。"
        },
        {
          id: "yinGrows",
          zh: "阴长",
          en: "yin grows",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 0,
          acceptEn: ["yin grows", "growth of yin"],
          distractorsEn: ["yang grows", "yin decreases", "yang declines"],
          note: "阴长 = yin grows；箭头表示月经周期中的连续变化。"
        },
        {
          id: "yinPeak",
          zh: "重阴转阳",
          en: "yin reaches its peak and transforms into yang",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 0,
          acceptEn: ["yin reaches its peak and transforms into yang", "yin peaks and transforms into yang"],
          distractorsEn: ["yin remains unchanged", "yang reaches its peak and transforms into yin", "yin and yang are balanced"],
          note: "重阴转阳 = yin reaches its peak and transforms into yang；重阴指阴盛至极。"
        },
        {
          id: "yangGrows",
          zh: "阳长",
          en: "yang grows",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 0,
          acceptEn: ["yang grows", "growth of yang"],
          distractorsEn: ["yin grows", "yang decreases", "yin declines"],
          note: "阳长 = yang grows。"
        },
        {
          id: "yangPeak",
          zh: "重阳转阴",
          en: "yang reaches its peak and transforms into yin",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 0,
          acceptEn: ["yang reaches its peak and transforms into yin", "yang peaks and transforms into yin"],
          distractorsEn: ["yang remains unchanged", "yin reaches its peak and transforms into yang", "yin and yang are balanced"],
          note: "重阳转阴 = yang reaches its peak and transforms into yin；重阳指阳盛至极。"
        },
        {
          id: "reproductiveMedicine",
          zh: "生殖医学",
          en: "reproductive medicine",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 1,
          acceptEn: ["reproductive medicine", "reproduction medicine"],
          distractorsEn: ["clinical psychology", "internal medicine", "respiratory medicine"],
          note: "生殖医学 = reproductive medicine；reproductive 是“生殖的”。"
        },
        {
          id: "phasedFramework",
          zh: "这种分期",
          en: "phased framework",
          zhMark: null,
          enMark: "red",
          sentence: 1,
          acceptEn: ["phased framework", "phase-based framework"],
          distractorsEn: ["single-stage theory", "random process", "final phase"],
          note: "phased framework 指按阶段划分的框架；中文“这种分期”未单独标黄，英文标红。"
        },
        {
          id: "alignsWith",
          zh: "吻合",
          en: "aligns with",
          zhMark: "red",
          enMark: "red",
          sentence: 1,
          acceptEn: ["aligns with", "matches", "is consistent with"],
          distractorsEn: ["differs from", "contradicts", "ignores"],
          note: "align with 与……相一致；文中 closely aligns with 高度吻合。"
        },
        {
          id: "follicular",
          zh: "卵泡发育",
          en: "follicular development",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 1,
          acceptEn: ["follicular development", "follicle development"],
          distractorsEn: ["corpus luteum formation", "ovulation", "endometrial shedding"],
          note: "卵泡发育 = follicular development；follicle 是“卵泡”。"
        },
        {
          id: "ovulation",
          zh: "排卵",
          en: "ovulation",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 1,
          acceptEn: ["ovulation"],
          distractorsEn: ["fertilization", "implantation", "menstruation"],
          note: "排卵 = ovulation；ovulate 是动词“排卵”。"
        },
        {
          id: "corpusLuteum",
          zh: "黄体形成",
          en: "corpus luteum formation",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 1,
          acceptEn: ["corpus luteum formation", "formation of the corpus luteum"],
          distractorsEn: ["follicular development", "ovulation", "endometrial receptivity"],
          note: "黄体 = corpus luteum，黄体形成 = corpus luteum formation。"
        },
        {
          id: "tcmTherapy",
          zh: "中药周期疗法",
          en: "TCM herbal therapy",
          zhMark: "yellow",
          enMark: null,
          sentence: 2,
          acceptEn: ["TCM herbal therapy", "TCM cyclic therapy", "TCM cyclical therapy", "TCM cycle therapy"],
          distractorsEn: ["acupuncture therapy", "dietary therapy", "surgical therapy"],
          note: "参考译文把“中药周期疗法”简化成 TCM herbal therapy；更完整可说 TCM cyclic therapy（周期疗法）。"
        },
        {
          id: "ivfCycle",
          zh: "试管婴儿治疗周期",
          en: "IVF treatment cycle",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 2,
          acceptEn: ["IVF treatment cycle", "in vitro fertilization treatment cycle"],
          distractorsEn: ["ovulation induction cycle", "menstrual cycle", "embryo transfer cycle"],
          note: "IVF = in vitro fertilization（体外受精/试管婴儿）；IVF treatment cycle 试管婴儿治疗周期。"
        },
        {
          id: "endometrial",
          zh: "子宫内膜容受性",
          en: "endometrial receptivity",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 2,
          acceptEn: ["endometrial receptivity"],
          distractorsEn: ["endometrial thickness", "embryo quality", "ovarian reserve"],
          note: "子宫内膜容受性 = endometrial receptivity；receptivity 是“接受能力/容受性”。"
        },
        {
          id: "implantationRate",
          zh: "胚胎着床率",
          en: "embryo implantation rate",
          zhMark: "yellow",
          enMark: "yellow",
          sentence: 2,
          acceptEn: ["embryo implantation rate", "implantation rate"],
          distractorsEn: ["ovulation rate", "fertilization rate", "live birth weight"],
          note: "胚胎着床率 = embryo implantation rate；implantation 是“着床/植入”。"
        }
      ]
    }
  ];

  window.APP_DATA.units.push(...units);
})();
