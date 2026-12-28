import type {
  NicheDefinition,
  NicheId,
  PersonalTalentDefinition,
  PersonalTalentId,
} from '@game-types/index';

/** 8 content niches: 4 unlocked by default + 4 unlocked through the Legacy Tree (GDD §4.1). */
export const NICHES: ReadonlyArray<NicheDefinition> = [
  {
    id: 'gaming',
    name: 'Gaming',
    description: 'Chi phí vừa, dễ ra đều, thiên về Duyên ống kính & PC.',
    unlockedByDefault: true,
    baseSupplyCost: 40,
    baseEnergyCost: 16,
    baseHealthCost: 3,
    baseStressCost: 6,
    rpmMultiplier: 1.0,
    favoredTalents: ['comedy', 'deep_dive'],
    primarySkills: ['charisma', 'algorithmSeo'],
  },
  {
    id: 'mukbang',
    name: 'Mukbang',
    description: 'Dễ nổ view, tốn nguyên liệu đồ ăn, quay dày dễ tụt sức khỏe.',
    unlockedByDefault: true,
    baseSupplyCost: 70,
    baseEnergyCost: 14,
    baseHealthCost: 8,
    baseStressCost: 4,
    rpmMultiplier: 0.9,
    favoredTalents: ['comedy', 'trend_hunter'],
    primarySkills: ['charisma'],
  },
  {
    id: 'travel',
    name: 'Du lịch',
    description: 'Hình ảnh đẹp, hút nhãn hàng, tốn vốn & năng lượng nhưng giảm nhẹ Stress.',
    unlockedByDefault: true,
    baseSupplyCost: 140,
    baseEnergyCost: 24,
    baseHealthCost: 2,
    baseStressCost: -4,
    rpmMultiplier: 1.1,
    favoredTalents: ['cozy_chill', 'storytelling'],
    primarySkills: ['editing', 'charisma'],
  },
  {
    id: 'review',
    name: 'Review',
    description: 'RPM & uy tín cao, cần vốn mua sản phẩm thật, Edit & ánh sáng tốt.',
    unlockedByDefault: true,
    baseSupplyCost: 100,
    baseEnergyCost: 14,
    baseHealthCost: 2,
    baseStressCost: 6,
    rpmMultiplier: 1.3,
    favoredTalents: ['deep_dive', 'trend_hunter'],
    primarySkills: ['editing', 'algorithmSeo'],
  },
  {
    id: 'cooking',
    name: 'Nấu ăn / Ẩm thực',
    description: 'Chi phí nguyên liệu vừa, tỉ lệ Fan cứng cao, bền vững hơn Mukbang.',
    unlockedByDefault: false,
    baseSupplyCost: 60,
    baseEnergyCost: 16,
    baseHealthCost: 2,
    baseStressCost: 0,
    rpmMultiplier: 1.1,
    favoredTalents: ['cozy_chill', 'storytelling'],
    primarySkills: ['editing', 'charisma'],
  },
  {
    id: 'podcast',
    name: 'Podcast / Tâm sự',
    description: 'Vật tư rất rẻ, ưu tiên Duyên ống kính & Micro xịn, tạo Fan cứng cực mạnh.',
    unlockedByDefault: false,
    baseSupplyCost: 15,
    baseEnergyCost: 12,
    baseHealthCost: 1,
    baseStressCost: 3,
    rpmMultiplier: 1.2,
    favoredTalents: ['storytelling', 'deep_dive'],
    primarySkills: ['charisma'],
  },
  {
    id: 'lifestyle',
    name: 'Thời trang / Lifestyle',
    description: 'Hút Booking nhãn hàng cực tốt, cần Ánh sáng & Môi trường đẹp.',
    unlockedByDefault: false,
    baseSupplyCost: 90,
    baseEnergyCost: 15,
    baseHealthCost: 2,
    baseStressCost: 5,
    rpmMultiplier: 1.2,
    favoredTalents: ['trend_hunter', 'comedy'],
    primarySkills: ['editing', 'charisma'],
  },
  {
    id: 'education',
    name: 'Kiến thức / Tài chính',
    description: 'RPM cao nhất game, đòi hỏi Edit & Uy tín cao.',
    unlockedByDefault: false,
    baseSupplyCost: 50,
    baseEnergyCost: 18,
    baseHealthCost: 2,
    baseStressCost: 8,
    rpmMultiplier: 1.8,
    favoredTalents: ['deep_dive', 'storytelling'],
    primarySkills: ['editing', 'algorithmSeo'],
  },
];

/** 5 personal talents (GDD §4.2). */
export const TALENTS: ReadonlyArray<PersonalTalentDefinition> = [
  {
    id: 'comedy',
    name: 'Hài hước / Lầy lội',
    description: 'Tăng tỉ lệ Viral & tương tác TikTok.',
    preferredNiches: ['gaming', 'mukbang', 'lifestyle'],
  },
  {
    id: 'storytelling',
    name: 'Kể chuyện cảm xúc',
    description: 'Tăng chuyển đổi Fan cứng & độ giữ chân YouTube.',
    preferredNiches: ['travel', 'podcast', 'cooking', 'education'],
  },
  {
    id: 'deep_dive',
    name: 'Phân tích có tâm',
    description: 'Tăng Uy tín & điểm chất lượng Review/Kiến thức/Gaming.',
    preferredNiches: ['review', 'education', 'gaming'],
  },
  {
    id: 'trend_hunter',
    name: 'Nhạy bắt Trend',
    description: 'Tăng thưởng khi làm đúng Chủ đề Xu hướng tháng.',
    preferredNiches: ['mukbang', 'lifestyle', 'review'],
  },
  {
    id: 'cozy_chill',
    name: 'Chữa lành / Chill',
    description: 'Giảm Stress khi quay Du lịch/Nấu ăn/Podcast, tăng fan trung thành.',
    preferredNiches: ['travel', 'cooking', 'podcast'],
  },
];

export const ALL_TALENT_IDS: ReadonlyArray<PersonalTalentId> = TALENTS.map((t) => t.id);

/** Niches where `cozy_chill` reduces filming stress (GDD §4.2). */
export const COZY_NICHES: ReadonlyArray<NicheId> = ['travel', 'cooking', 'podcast'];

const NICHE_BY_ID = new Map<NicheId, NicheDefinition>(NICHES.map((n) => [n.id, n]));
const TALENT_BY_ID = new Map<PersonalTalentId, PersonalTalentDefinition>(
  TALENTS.map((t) => [t.id, t]),
);

export function getNiche(id: NicheId): NicheDefinition {
  const niche = NICHE_BY_ID.get(id);
  if (!niche) throw new Error(`Unknown niche: ${id}`);
  return niche;
}

export function getTalent(id: PersonalTalentId): PersonalTalentDefinition {
  const talent = TALENT_BY_ID.get(id);
  if (!talent) throw new Error(`Unknown talent: ${id}`);
  return talent;
}

/** 2 trend topic titles per niche, used by the monthly trend generator. */
export const TREND_TOPICS: Readonly<Record<NicheId, ReadonlyArray<string>>> = {
  gaming: ['Speedrun tựa game huyền thoại', 'Leo rank xuyên đêm cùng fan'],
  mukbang: ['Thử thách ăn cay cấp độ 7', 'Ăn sập chợ đêm 100K'],
  travel: ['Phượt 0 đồng cuối tuần', 'Săn mây đỉnh núi lúc bình minh'],
  review: ['Đập hộp đồ công nghệ giá rẻ', 'So kè hàng chính hãng vs hàng nhái'],
  cooking: ['Nấu cơm nhà 30K cho 4 người', 'Món ngon ngày mưa'],
  podcast: ['Tâm sự tuổi 25 hoang mang', 'Chuyện nghề không ai kể'],
  lifestyle: ['Phối đồ 7 ngày 1 chiếc áo', 'Dọn phòng trọ đổi đời'],
  education: ['Quản lý tài chính tuổi 20', 'Giải thích kinh tế trong 60 giây'],
};
