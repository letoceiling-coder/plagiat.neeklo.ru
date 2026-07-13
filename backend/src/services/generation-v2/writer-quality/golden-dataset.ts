// @ts-nocheck
import type { GoldenBenchmarkCase, BenchmarkDirection } from "../shared/types/writer-quality.types";
import {
  DIRECTION_LABELS,
  DIRECTIONS,
  TOPICS_PER_DIRECTION,
  WRITER_QUALITY_PHASE,
} from "./writer-quality.constants";

const TOPIC_TEMPLATES: Record<BenchmarkDirection, string[]> = {
  it: [
    "Цифровая трансформация предприятия",
    "DevOps-практики в разработке ПО",
    "Кибербезопасность облачных сервисов",
    "Микросервисная архитектура ERP",
    "Big Data в логистике",
    "Искусственный интеллект в HR",
    "Blockchain в документообороте",
    "Low-code платформы автоматизации",
    "CI/CD в enterprise-проектах",
    "Data governance в корпорации",
  ],
  economics: [
    "Инфляционные риски региональной экономики",
    "Цифровизация малого бизнеса",
    "ESG-инвестиции на фондовом рынке",
    "Макроэффекты санкционных ограничений",
    "Поведенческая экономика потребления",
    "Кластерная политика региона",
    "Теневая экономика и учёт",
    "Валютные риски импортозамещения",
    "Экономика знаний в вузе",
    "Ценовая эластичность FMCG",
  ],
  management: [
    "Agile-трансформация IT-департамента",
    "KPI системы управления персоналом",
    "Управление изменениями в M&A",
    "Lean-менеджмент на производстве",
    "Корпоративная культура remote-команды",
    "Стратегическое планирование SME",
    "OKR в продуктовой компании",
    "Управление проектами госзаказа",
    "Риск-менеджмент supply chain",
    "Talent management в ритейле",
  ],
  marketing: [
    "Performance-маркетинг e-commerce",
    "Брендинг регионального продукта",
    "CRM-стратегия B2B",
    "Кontent-маркетинг EdTech",
    "SMM стратегия HoReCa",
    "Customer journey mapping",
    "Программа лояльности ритейла",
    "Influencer marketing FMCG",
    "SEO-стратегия маркетплейса",
    "Product marketing SaaS",
  ],
  law: [
    "Защита персональных данных организации",
    "Корпоративное право стартапа",
    "Трудовые споры удалённых сотрудников",
    "Антimonopoly compliance",
    "Договорная работа IT-аутсорса",
    "Intellectual property в R&D",
    "Административная ответственность бизнеса",
    "Семейное право и медиация",
    "Банкротство должника-юрлица",
    "Правовое регулирование криптовалют",
  ],
  pedagogy: [
    "Проектное обучение в вузе",
    "Цифровая грамотность школьников",
    "Inclusive education практики",
    "Gamification в дистанционном обучении",
    "Формирующее оценивание STEM",
    "Soft skills в SPO",
    "Методика case-study",
    "Педагогический дизайн LMS",
    "Профориентация старшеклассников",
    "Компетентностный подход ФГОС",
  ],
  psychology: [
    "Выгорание IT-специалистов",
    "Стресс-менеджмент студентов",
    "Психология принятия решений",
    "Эмоциональный интеллект лидера",
    "Когнитивные искажения в финансах",
    "Психодиагностика команды",
    "Психология потребительского выбора",
    "Ресурсное состояние педагога",
    "Психологическая безопасность в группе",
    "Мотивация удалённой работы",
  ],
  public_admin: [
    "Государственно-частное партнёрство",
    "Цифровые госуслуги региона",
    "Муниципальное управление ЖКХ",
    "Аnticorruption policy в ведомстве",
    "Public procurement optimization",
    "GR-стратегия отрасли",
    "Smart city инициативы",
    "Социальная политика муниципалитета",
    "Кадровая политика госслужбы",
    "Региональное стратегическое планирование",
  ],
  finance: [
    "Управление ликвидностью банка",
    "FinTech и open banking",
    "Кредитный скоринг SME",
    "IFRS отчётность холдинга",
    "Управление портфелем облигаций",
    "Factoring для экспортёров",
    "Budgeting в manufacturing",
    "Tax planning группы компаний",
    "Risk-adjusted return проектов",
    "ESG reporting банка",
  ],
  construction: [
    "BIM в проектировании жилых комплексов",
    "Energy efficiency зданий",
    "Управление строительным проектом",
    "Сmetное нормирование подряда",
    "Industrial safety на площадке",
    "Green building сертификация",
    "Lean construction практики",
    "Quality control бетонных работ",
    "Logistics стройматериалов",
    "Renovation historic buildings",
  ],
};

const TERMINOLOGY_BY_DIRECTION: Record<BenchmarkDirection, string[]> = {
  it: ["архитектура", "система", "данные", "процесс", "интеграция"],
  economics: ["экономика", "рынок", "показатель", "анализ", "эффект"],
  management: ["управление", "стратегия", "процесс", "KPI", "организация"],
  marketing: ["рынок", "клиент", "бренд", "стратегия", "канал"],
  law: ["право", "норма", "ответственность", "договор", "регулирование"],
  pedagogy: ["обучение", "компетенция", "методика", "студент", "результат"],
  psychology: ["мотивация", "стресс", "поведение", "личность", "группа"],
  public_admin: ["государство", "политика", "управление", "услуга", "регион"],
  finance: ["финансы", "риск", "доходность", "ликвидность", "отчётность"],
  construction: ["проект", "строительство", "норма", "контроль", "ресурс"],
};

function buildCase(direction: BenchmarkDirection, index: number): GoldenBenchmarkCase {
  const topic = TOPIC_TEMPLATES[direction][index];
  const id = `golden-${direction}-${String(index + 1).padStart(2, "0")}`;
  const sectionTitle = `1.1 ${topic.slice(0, 40)}`;

  return {
    id,
    topic,
    direction,
    directionLabel: DIRECTION_LABELS[direction],
    researchCard: {
      topic,
      domain: direction,
      subject: topic,
      goal: `Исследовать и обосновать подходы к теме «${topic}»`,
      researchType: "mixed",
      keyConcepts: TERMINOLOGY_BY_DIRECTION[direction].slice(0, 3),
      tasks: ["Теоретический анализ", "Практическая часть", "Выводы"],
    },
    outline: {
      title: `ВКР: ${topic}`,
      chapters: [
        {
          num: 1,
          title: "Теоретические основы",
          sections: [sectionTitle, "1.2 Методология", "1.3 Обзор литературы"],
        },
        {
          num: 2,
          title: "Практическая часть",
          sections: ["2.1 Анализ объекта", "2.2 Рекомендации"],
        },
      ],
    },
    chapterPlan: {
      chapterNum: 1,
      title: "Теоретические основы",
      sections: [
        { num: "1.1", title: sectionTitle, targetWords: 2500 + index * 50 },
        { num: "1.2", title: "1.2 Методология", targetWords: 2000 },
      ],
    },
    expectations: {
      expectedStructure: ["введение в тему", "теоретическая позиция", "выводы", "ссылки"],
      expectedTerminology: TERMINOLOGY_BY_DIRECTION[direction],
      expectedSections: ["1.1", "1.2"],
      expectedReferencesCount: 3 + (index % 3),
      targetWords: 2500 + index * 50,
    },
    phase: WRITER_QUALITY_PHASE,
  };
}

export function generateGoldenDataset(): GoldenBenchmarkCase[] {
  const cases: GoldenBenchmarkCase[] = [];
  for (const direction of DIRECTIONS) {
    for (let i = 0; i < TOPICS_PER_DIRECTION; i++) {
      cases.push(buildCase(direction, i));
    }
  }
  return cases;
}

export const GOLDEN_DATASET = generateGoldenDataset();
