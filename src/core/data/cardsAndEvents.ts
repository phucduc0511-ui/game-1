import type {
  DevelopmentCardDefinition,
  FilmingIncident,
  RandomEventDefinition,
  StudioIncidentOption,
} from '@game-types/index';

// ---------------------------------------------------------------------------
// Development Cards (GDD §6.1) — 12 cards
// ---------------------------------------------------------------------------

export const CARD_IDS = {
  multitaskMaster: 'multitask_master',
  goldenHand: 'golden_hand',
  familyAnchor: 'family_anchor',
  dramaLord: 'drama_lord',
  saleHunter: 'sale_hunter',
  lifeBalance: 'life_balance',
  algorithmWhisperer: 'algorithm_whisperer',
  ironBody: 'iron_body',
  secondTalent: 'second_talent',
  rapidLearner: 'rapid_learner',
  viralSpark: 'viral_spark',
  brandMagnet: 'brand_magnet',
} as const;

export const DEVELOPMENT_CARDS: ReadonlyArray<DevelopmentCardDefinition> = [
  {
    id: CARD_IDS.multitaskMaster,
    name: 'Bậc Thầy Đa Nhiệm',
    description: 'Xóa bỏ hoàn toàn phạt loãng tệp khi làm đa ngành.',
    badge: '🔀',
    rarity: 'rare',
  },
  {
    id: CARD_IDS.goldenHand,
    name: 'Bàn Tay Vàng Block-Edit',
    description: 'Khối Hậu kỳ +35% điểm & tặng 1 khối Hiệu ứng 1×1 miễn phí mỗi clip.',
    badge: '✋',
    rarity: 'epic',
  },
  {
    id: CARD_IDS.familyAnchor,
    name: 'Gia Đình Là Điểm Tựa',
    description: 'Quan hệ Gia đình không tụt theo tháng & giảm thêm 4 Stress mỗi đầu tháng.',
    badge: '🏠',
    rarity: 'common',
  },
  {
    id: CARD_IDS.dramaLord,
    name: 'Chúa Tể Drama',
    description: 'Khi dính phốt, clip được gấp đôi View (vẫn mất Uy tín).',
    badge: '🎭',
    rarity: 'rare',
  },
  {
    id: CARD_IDS.saleHunter,
    name: 'Săn Sale Vật Tư',
    description: 'Giảm 20% chi phí Vật tư & Thiết bị trong suốt kiếp.',
    badge: '🏷️',
    rarity: 'common',
  },
  {
    id: CARD_IDS.lifeBalance,
    name: 'Cân Bằng Cuộc Sống',
    description: 'Giảm 25% Stress nhận vào từ công việc & quay clip.',
    badge: '⚖️',
    rarity: 'rare',
  },
  {
    id: CARD_IDS.algorithmWhisperer,
    name: 'Thì Thầm Thuật Toán',
    description: '+15 Độ tin cậy thuật toán & +10% lượt tiếp cận mỗi clip.',
    badge: '📈',
    rarity: 'rare',
  },
  {
    id: CARD_IDS.ironBody,
    name: 'Thể Lực Thép',
    description: 'Quay clip chỉ tốn 50% Sức khỏe & hồi thêm 10 Năng lượng mỗi tháng.',
    badge: '💪',
    rarity: 'common',
  },
  {
    id: CARD_IDS.secondTalent,
    name: 'Sở Trường Thứ Hai',
    description: 'Mở thêm 1 Sở trường cá nhân ngẫu nhiên.',
    badge: '🌟',
    rarity: 'epic',
  },
  {
    id: CARD_IDS.rapidLearner,
    name: 'Tự Học Thần Tốc',
    description: 'Khóa học +30% hiệu quả & rẻ hơn 15%.',
    badge: '📚',
    rarity: 'common',
  },
  {
    id: CARD_IDS.viralSpark,
    name: 'Ngòi Nổ Viral',
    description: '+5% tỉ lệ Viral cho mọi clip.',
    badge: '🔥',
    rarity: 'rare',
  },
  {
    id: CARD_IDS.brandMagnet,
    name: 'Nam Châm Nhãn Hàng',
    description: 'Tiền Booking +30% & +10 Uy tín thương hiệu ngay lập tức.',
    badge: '🧲',
    rarity: 'common',
  },
];

/**
 * Internal effect description for development cards (the contract only carries display data).
 * One-shot effects are applied on pick; flag-style effects are checked by engines via `hasCard`.
 */
export interface CardEffect {
  readonly stressGainMultiplierFactor?: number;
  readonly courseExpMultiplierBonus?: number;
  readonly courseCostMultiplierFactor?: number;
  readonly supplyCostMultiplierFactor?: number;
  readonly ignoreAudienceDilution?: boolean;
  readonly algorithmTrustDelta?: number;
  readonly brandReputationDelta?: number;
  readonly grantExtraTalent?: boolean;
}

export const CARD_EFFECTS: Readonly<Record<string, CardEffect>> = {
  [CARD_IDS.multitaskMaster]: { ignoreAudienceDilution: true },
  [CARD_IDS.goldenHand]: {},
  [CARD_IDS.familyAnchor]: {},
  [CARD_IDS.dramaLord]: {},
  [CARD_IDS.saleHunter]: { supplyCostMultiplierFactor: 0.8 },
  [CARD_IDS.lifeBalance]: { stressGainMultiplierFactor: 0.75 },
  [CARD_IDS.algorithmWhisperer]: { algorithmTrustDelta: 15 },
  [CARD_IDS.ironBody]: {},
  [CARD_IDS.secondTalent]: { grantExtraTalent: true },
  [CARD_IDS.rapidLearner]: { courseExpMultiplierBonus: 0.3, courseCostMultiplierFactor: 0.85 },
  [CARD_IDS.viralSpark]: {},
  [CARD_IDS.brandMagnet]: { brandReputationDelta: 10 },
};

/** Flag-card tuning used by engines. */
export const CARD_TUNING = {
  goldenHandPostBonus: 0.35,
  familyAnchorStressRelief: 4,
  dramaLordViewMultiplier: 2,
  saleHunterEquipmentFactor: 0.8,
  algorithmWhispererReach: 1.1,
  ironBodyHealthFactor: 0.5,
  ironBodyEnergyRecovery: 10,
  viralSparkChance: 0.05,
  brandMagnetPayoutFactor: 1.3,
} as const;

// ---------------------------------------------------------------------------
// Real-life & career random events — 12 events
// ---------------------------------------------------------------------------

export const RANDOM_EVENTS: ReadonlyArray<RandomEventDefinition> = [
  {
    id: 'family_dinner_pressure',
    title: 'Bữa cơm gia đình căng thẳng',
    description: 'Bố mẹ hỏi: “Làm YouTube thì bao giờ mới ổn định?”',
    weight: 3,
    choices: [
      {
        id: 'explain',
        label: 'Kiên nhẫn giải thích kế hoạch',
        description: 'Gia đình hiểu hơn nhưng bạn hơi mệt.',
        effect: { relationshipDeltas: { family: 8 }, stressDelta: 4 },
      },
      {
        id: 'avoid',
        label: 'Lảng sang chuyện khác',
        description: 'Nhẹ đầu lúc này, nhưng gia đình buồn.',
        effect: { relationshipDeltas: { family: -8 }, stressDelta: -3 },
      },
    ],
  },
  {
    id: 'laptop_broken',
    title: 'Laptop sập nguồn giữa đêm',
    description: 'Deadline clip ngày mai mà máy không lên!',
    weight: 2,
    choices: [
      {
        id: 'repair',
        label: 'Mang đi sửa ngay',
        description: 'Tốn tiền nhưng yên tâm.',
        effect: { cashDelta: -250 },
      },
      {
        id: 'push_through',
        label: 'Mượn máy bạn làm xuyên đêm',
        description: 'Tiết kiệm tiền, đổi bằng sức lực.',
        effect: { stressDelta: 10, energyDelta: -15, relationshipDeltas: { friends: 3 } },
      },
    ],
  },
  {
    id: 'friend_wedding',
    title: 'Đám cưới bạn thân',
    description: 'Cả nhóm bạn đều đi, còn bạn đang kẹt lịch quay.',
    weight: 2,
    choices: [
      {
        id: 'attend',
        label: 'Đi dự & mừng cưới',
        description: 'Vui vẻ, gắn kết, tốn chút tiền.',
        effect: { cashDelta: -150, relationshipDeltas: { friends: 12 }, stressDelta: -6 },
      },
      {
        id: 'skip',
        label: 'Ở nhà quay clip',
        description: 'Bạn bè hơi tự ái.',
        effect: { relationshipDeltas: { friends: -10 } },
      },
    ],
  },
  {
    id: 'comment_storm',
    title: 'Bão bình luận soi mói',
    description: 'Một clip cũ bị đào lại và chỉ trích gay gắt.',
    minSubscribers: 2_000,
    weight: 2,
    choices: [
      {
        id: 'reply_calm',
        label: 'Đăng clip phản hồi bình tĩnh',
        description: 'Khán giả đánh giá cao sự chân thành.',
        effect: { brandReputationDelta: 4, stressDelta: 6 },
      },
      {
        id: 'ignore',
        label: 'Im lặng cho qua',
        description: 'Đỡ mệt nhưng thuật toán giảm đề xuất.',
        effect: { stressDelta: 2, algorithmTrustDelta: -3 },
      },
    ],
  },
  {
    id: 'flu_season',
    title: 'Cảm cúm mùa',
    description: 'Đầu nặng, mũi nghẹt, giọng khàn đặc.',
    weight: 2,
    choices: [
      {
        id: 'see_doctor',
        label: 'Đi khám & nghỉ ngơi',
        description: 'Tốn tiền nhưng khỏe nhanh.',
        effect: { cashDelta: -120, healthDelta: 6, energyDelta: 10 },
      },
      {
        id: 'tough_it_out',
        label: 'Uống thuốc cố quay tiếp',
        description: 'Tiết kiệm nhưng hại sức khỏe.',
        effect: { healthDelta: -15, stressDelta: 5 },
      },
    ],
  },
  {
    id: 'collab_invite',
    title: 'Lời mời Collab',
    description: 'Một creator cùng tầm rủ làm clip chung.',
    minSubscribers: 1_000,
    weight: 2,
    choices: [
      {
        id: 'accept',
        label: 'Nhận lời ngay',
        description: 'Thêm Sub & Fan cứng, tốn sức.',
        effect: {
          subscribersDelta: 300,
          coreFansDelta: 40,
          energyDelta: -10,
          relationshipDeltas: { partner_collab: 6 },
        },
      },
      {
        id: 'decline',
        label: 'Từ chối khéo',
        description: 'Giữ lịch nghỉ ngơi.',
        effect: { stressDelta: -3 },
      },
    ],
  },
  {
    id: 'landlord_raise',
    title: 'Chủ trọ đòi tăng giá',
    description: '“Tháng này điện nước tăng, em gửi thêm nhé!”',
    weight: 2,
    choices: [
      {
        id: 'pay',
        label: 'Trả cho xong',
        description: 'Mất tiền nhưng yên ổn.',
        effect: { cashDelta: -200 },
      },
      {
        id: 'negotiate',
        label: 'Thương lượng',
        description: 'Bớt được phần lớn, hơi căng thẳng.',
        effect: { cashDelta: -60, stressDelta: 6 },
      },
    ],
  },
  {
    id: 'algorithm_shift',
    title: 'Thuật toán đổi gió',
    description: 'Nền tảng ưu tiên định dạng mới, view giảm đột ngột.',
    minMonth: 6,
    weight: 2,
    choices: [
      {
        id: 'adapt',
        label: 'Học & thích nghi ngay',
        description: 'Thuật toán tin tưởng hơn, bạn mệt hơn.',
        effect: { algorithmTrustDelta: 8, stressDelta: 5 },
      },
      {
        id: 'stay',
        label: 'Giữ phong cách cũ',
        description: 'Fan cứng vui, thuật toán thì không.',
        effect: { algorithmTrustDelta: -6, coreFansDelta: 20 },
      },
    ],
  },
  {
    id: 'weekend_date',
    title: 'Hẹn hò cuối tuần',
    description: 'Người ấy muốn đi chơi đúng lúc bạn định quay.',
    weight: 2,
    choices: [
      {
        id: 'go',
        label: 'Đi chơi thôi!',
        description: 'Tình cảm thăng hoa, Stress giảm.',
        effect: { cashDelta: -100, relationshipDeltas: { partner_collab: 12 }, stressDelta: -8 },
      },
      {
        id: 'work',
        label: 'Ở nhà làm việc',
        description: 'Người ấy giận dỗi.',
        effect: { relationshipDeltas: { partner_collab: -10 }, stressDelta: 3 },
      },
    ],
  },
  {
    id: 'gear_giveaway',
    title: 'Nhãn hàng gửi đồ tặng',
    description: 'Một thương hiệu gửi quà kèm lời nhắn “review giúp nhé”.',
    minSubscribers: 5_000,
    weight: 1,
    choices: [
      {
        id: 'accept_gift',
        label: 'Nhận & bán lại',
        description: 'Có tiền, mất chút uy tín.',
        effect: { cashDelta: 300, brandReputationDelta: -3 },
      },
      {
        id: 'decline_gift',
        label: 'Từ chối, giữ sự khách quan',
        description: 'Khán giả tôn trọng bạn hơn.',
        effect: { brandReputationDelta: 4 },
      },
    ],
  },
  {
    id: 'old_video_revival',
    title: 'Video cũ bất ngờ hồi sinh',
    description: 'Một clip từ tháng trước bỗng lên đề xuất!',
    minMonth: 4,
    weight: 2,
    choices: [
      {
        id: 'ride_wave',
        label: 'Đẩy mạnh chia sẻ',
        description: 'Thêm Sub & thuật toán tin tưởng.',
        effect: { subscribersDelta: 400, algorithmTrustDelta: 4 },
      },
      {
        id: 'stay_humble',
        label: 'Cảm ơn fan cũ',
        description: 'Fan cứng tăng mạnh.',
        effect: { coreFansDelta: 60 },
      },
    ],
  },
  {
    id: 'burnout_warning',
    title: 'Cơ thể báo động',
    description: 'Mất ngủ, đau đầu liên tục sau nhiều tuần cày.',
    minMonth: 3,
    weight: 2,
    choices: [
      {
        id: 'take_break',
        label: 'Nghỉ ngơi vài ngày',
        description: 'Tốn chút tiền, hồi phục rõ rệt.',
        effect: { stressDelta: -15, cashDelta: -100, energyDelta: 20 },
      },
      {
        id: 'ignore_warning',
        label: 'Kệ, cày tiếp',
        description: 'Sức khỏe đi xuống.',
        effect: { healthDelta: -12, stressDelta: 8 },
      },
    ],
  },
];

// ---------------------------------------------------------------------------
// Fun studio incidents for the filming mini-game (Kiểu B) — 10 incidents
// ---------------------------------------------------------------------------

export interface StudioIncidentTemplate {
  readonly id: string;
  readonly title: string;
  readonly prompt: string;
  readonly options: readonly [StudioIncidentOption, StudioIncidentOption, StudioIncidentOption];
}

export const STUDIO_INCIDENTS: ReadonlyArray<StudioIncidentTemplate> = [
  {
    id: 'neighbor_drilling',
    title: 'Hàng xóm khoan tường',
    prompt: 'Đang quay thì tiếng khoan vang lên ầm ầm!',
    options: [
      { id: 'lean_in', label: '🤣 Biến tiếng khoan thành nhạc nền', hint: 'Hài hước, dễ viral', scoreBonus: 25, energyDelta: -3, stressDelta: 0 },
      { id: 'wait', label: '⏳ Đợi yên tĩnh rồi quay lại', hint: 'An toàn', scoreBonus: 12, energyDelta: -5, stressDelta: 2 },
      { id: 'complain', label: '😤 Sang gõ cửa phàn nàn', hint: 'Tốn sức', scoreBonus: 0, energyDelta: -8, stressDelta: 6 },
    ],
  },
  {
    id: 'spicy_choke',
    title: 'Ăn cay sặc sụa',
    prompt: 'Miếng ớt cuối cùng khiến bạn ho không ngừng.',
    options: [
      { id: 'keep_rolling', label: '🎥 Cứ để máy quay, khán giả thích!', hint: 'Chân thật', scoreBonus: 28, energyDelta: -6, stressDelta: 2 },
      { id: 'drink_milk', label: '🥛 Uống sữa rồi diễn tiếp', hint: 'Ổn định', scoreBonus: 15, energyDelta: -2, stressDelta: 0 },
      { id: 'cut', label: '✂️ Cắt bỏ đoạn này', hint: 'Mất khoảnh khắc', scoreBonus: 3, energyDelta: 0, stressDelta: -1 },
    ],
  },
  {
    id: 'dropped_product',
    title: 'Rớt sản phẩm review',
    prompt: 'Chiếc tai nghe vừa đập hộp rơi thẳng xuống sàn!',
    options: [
      { id: 'durability_test', label: '🧪 Biến thành bài test độ bền', hint: 'Sáng tạo', scoreBonus: 26, energyDelta: -3, stressDelta: 3 },
      { id: 'laugh', label: '😅 Cười trừ, nhặt lên nói tiếp', hint: 'Dễ thương', scoreBonus: 14, energyDelta: 0, stressDelta: 0 },
      { id: 'panic', label: '😱 Hoảng hốt dừng quay', hint: 'Mất nhịp', scoreBonus: 0, energyDelta: -4, stressDelta: 5 },
    ],
  },
  {
    id: 'lag_spike',
    title: 'Rớt mạng lúc chơi game',
    prompt: 'Đúng pha quyết định thì màn hình đứng hình.',
    options: [
      { id: 'rage_comedy', label: '🎭 Diễn cảnh “tức đỏ mặt” thật lầy', hint: 'Lầy lội', scoreBonus: 24, energyDelta: -4, stressDelta: 1 },
      { id: 'hotspot', label: '📱 Phát 4G cứu nguy', hint: 'Kịp thời', scoreBonus: 15, energyDelta: -2, stressDelta: 1 },
      { id: 'restart', label: '🔁 Quay lại từ đầu', hint: 'Tốn thời gian', scoreBonus: 5, energyDelta: -8, stressDelta: 3 },
    ],
  },
  {
    id: 'cat_cameo',
    title: 'Mèo nhảy lên bàn',
    prompt: 'Boss mèo đi ngang qua ống kính, vẫy đuôi đầy thách thức.',
    options: [
      { id: 'feature_cat', label: '🐱 Cho boss làm khách mời', hint: 'Cưng xỉu', scoreBonus: 27, energyDelta: -2, stressDelta: -2 },
      { id: 'shoo', label: '👋 Nhẹ nhàng bế ra ngoài', hint: 'Bình thường', scoreBonus: 10, energyDelta: -1, stressDelta: 0 },
      { id: 'ignore_cat', label: '🙈 Kệ, quay tiếp', hint: 'Lộn xộn', scoreBonus: 4, energyDelta: 0, stressDelta: 2 },
    ],
  },
  {
    id: 'sudden_rain',
    title: 'Mưa bất chợt',
    prompt: 'Trời đổ mưa ngay giữa buổi quay ngoài trời.',
    options: [
      { id: 'rain_vibe', label: '🌧️ Quay cảnh mưa đầy cảm xúc', hint: 'Điện ảnh', scoreBonus: 25, energyDelta: -6, stressDelta: 0 },
      { id: 'cafe', label: '☕ Trú mưa quán cà phê, quay tiếp', hint: 'Linh hoạt', scoreBonus: 14, energyDelta: -2, stressDelta: -1 },
      { id: 'go_home', label: '🏃 Chạy về nhà', hint: 'Bỏ dở', scoreBonus: 0, energyDelta: -5, stressDelta: 4 },
    ],
  },
  {
    id: 'dead_mic',
    title: 'Micro hết pin',
    prompt: 'Quay xong 10 phút mới phát hiện không có tiếng!',
    options: [
      { id: 'voiceover', label: '🎙️ Lồng tiếng hài hước lại', hint: 'Sáng tạo', scoreBonus: 22, energyDelta: -6, stressDelta: 2 },
      { id: 'subtitle', label: '💬 Làm clip phụ đề + nhạc', hint: 'Tiết kiệm sức', scoreBonus: 13, energyDelta: -2, stressDelta: 0 },
      { id: 'reshoot', label: '🔁 Quay lại toàn bộ', hint: 'Rất mệt', scoreBonus: 8, energyDelta: -12, stressDelta: 5 },
    ],
  },
  {
    id: 'power_outage',
    title: 'Cúp điện',
    prompt: 'Cả khu trọ tối om, đèn quay tắt phụt.',
    options: [
      { id: 'candle_story', label: '🕯️ Kể chuyện dưới ánh nến', hint: 'Độc lạ', scoreBonus: 26, energyDelta: -3, stressDelta: 0 },
      { id: 'phone_light', label: '🔦 Dùng đèn flash điện thoại', hint: 'Tạm ổn', scoreBonus: 11, energyDelta: -2, stressDelta: 1 },
      { id: 'wait_power', label: '😩 Ngồi chờ có điện', hint: 'Mất buổi', scoreBonus: 0, energyDelta: 0, stressDelta: 5 },
    ],
  },
  {
    id: 'photobomb',
    title: 'Người lạ “photobomb”',
    prompt: 'Một chú bảo vệ vẫy tay chào vào ống kính.',
    options: [
      { id: 'interview', label: '🎤 Phỏng vấn nhanh chú bảo vệ', hint: 'Đời thường', scoreBonus: 24, energyDelta: -3, stressDelta: 0 },
      { id: 'wave_back', label: '👋 Vẫy tay lại rồi quay tiếp', hint: 'Vui vẻ', scoreBonus: 14, energyDelta: 0, stressDelta: 0 },
      { id: 'blur', label: '🌫️ Làm mờ hậu kỳ', hint: 'Tốn công', scoreBonus: 6, energyDelta: -4, stressDelta: 2 },
    ],
  },
  {
    id: 'forgot_script',
    title: 'Quên kịch bản',
    prompt: 'Đầu óc trống rỗng ngay câu mở đầu.',
    options: [
      { id: 'improvise', label: '🎲 Ứng biến tự nhiên', hint: 'Chân thật', scoreBonus: 23, energyDelta: -4, stressDelta: 3 },
      { id: 'cue_cards', label: '📝 Viết giấy nhắc dán cạnh máy', hint: 'Chắc chắn', scoreBonus: 15, energyDelta: -2, stressDelta: 0 },
      { id: 'give_up', label: '🛌 Để mai quay', hint: 'Mất hứng', scoreBonus: 0, energyDelta: 2, stressDelta: 4 },
    ],
  },
];

// ---------------------------------------------------------------------------
// Sprint 2A Context-Strict Filming Incidents (15 incidents across all 5 contexts)
// Every incident declares `allowedContexts` (and optional `allowedNiches`)
// and includes a `filmAsDrama: true` ("Quay luôn làm hậu trường") branch.
// ---------------------------------------------------------------------------

export const FILMING_INCIDENTS: ReadonlyArray<FilmingIncident> = [
  // ---- pc_desk ----
  {
    id: 'pc_lag_combat',
    title: 'Rớt mạng ngay pha combat tổng',
    prompt: 'Đúng pha highlight quyết định thì ping nhảy 999ms, màn hình đứng hình!',
    allowedContexts: ['pc_desk'],
    allowedNiches: ['gaming'],
    options: [
      {
        id: 'drama_rage_cam',
        label: '🎬 Quay luôn làm hậu trường: Diễn cảnh đập bàn lầy lội',
        hint: 'Tạo Source Drama cực dễ Viral (+Stress)',
        scoreBonus: 26,
        energyDelta: -4,
        stressDelta: 6,
        filmAsDrama: true,
      },
      {
        id: 'hotspot',
        label: '📱 Phát 4G cứu nguy kịp thời',
        hint: 'Ổn định, giữ nhịp trận đấu',
        scoreBonus: 16,
        energyDelta: -3,
        stressDelta: 2,
      },
      {
        id: 'reshoot_match',
        label: '🔁 Bỏ trận quay lại từ đầu',
        hint: 'An toàn nhưng tốn sức',
        scoreBonus: 6,
        energyDelta: -10,
        stressDelta: 3,
      },
    ],
  },
  {
    id: 'pc_bsod_crash',
    title: 'Màn hình xanh giữa buổi thu PC',
    prompt: 'Phần mềm quay màn hình đột ngột sập, quạt PC rít ầm ầm!',
    allowedContexts: ['pc_desk'],
    options: [
      {
        id: 'drama_tech_fail',
        label: '🎬 Quay luôn làm hậu trường: Rút điện thoại quay cảnh “kiếp nạn PC”',
        hint: 'Lưu Source Drama hậu trường (+Stress)',
        scoreBonus: 24,
        energyDelta: -4,
        stressDelta: 7,
        filmAsDrama: true,
      },
      {
        id: 'reboot_quick',
        label: '⚡ Khởi động lại và tiếp tục đoạn dang dở',
        hint: 'Nhanh gọn',
        scoreBonus: 14,
        energyDelta: -4,
        stressDelta: 3,
      },
      {
        id: 'lower_settings',
        label: '⚙️ Hạ cấu hình quay cho mượt',
        hint: 'Giảm rủi ro nhưng chất lượng vừa phải',
        scoreBonus: 8,
        energyDelta: -2,
        stressDelta: 1,
      },
    ],
  },
  {
    id: 'pc_noisy_fan',
    title: 'Tiếng quạt PC lọt thẳng vào mic',
    prompt: 'Thu xong 1 đoạn mới phát hiện tiếng quạt ù ù phía sau giọng nói.',
    allowedContexts: ['pc_desk'],
    options: [
      {
        id: 'drama_roast_pc',
        label: '🎬 Quay luôn làm hậu trường: Tự cà khịa “máy cày 2026”',
        hint: 'Source Drama hài hước, dễ giữ chân',
        scoreBonus: 22,
        energyDelta: -3,
        stressDelta: 4,
        filmAsDrama: true,
      },
      {
        id: 'noise_gate',
        label: '🎚️ Chỉnh lọc nhiễu phần mềm ngay',
        hint: 'Chuyên nghiệp',
        scoreBonus: 17,
        energyDelta: -3,
        stressDelta: 1,
      },
      {
        id: 'ignore_fan',
        label: '🙈 Kệ, quay tiếp cho kịp',
        hint: 'Hơi ồn',
        scoreBonus: 4,
        energyDelta: 0,
        stressDelta: 2,
      },
    ],
  },

  // ---- studio_tripod ----
  {
    id: 'studio_dropped_product',
    title: 'Rớt sản phẩm review ngay trước ống kính',
    prompt: 'Món đồ vừa đập hộp trượt tay rơi thẳng xuống bàn quay!',
    allowedContexts: ['studio_tripod'],
    allowedNiches: ['review', 'lifestyle'],
    options: [
      {
        id: 'drama_drop_test',
        label: '🎬 Quay luôn làm hậu trường: Biến thành bài test độ bền bất đắc dĩ',
        hint: 'Tạo Source Drama viral cực cao (+rủi ro Stress)',
        scoreBonus: 28,
        energyDelta: -3,
        stressDelta: 6,
        filmAsDrama: true,
      },
      {
        id: 'laugh_continue',
        label: '😅 Cười trừ, nhặt lên review tiếp',
        hint: 'Tự nhiên, an toàn',
        scoreBonus: 15,
        energyDelta: -2,
        stressDelta: 1,
      },
      {
        id: 'cut_retake',
        label: '✂️ Cắt bỏ, quay lại từ đầu',
        hint: 'Chỉnh chu nhưng mất thời gian',
        scoreBonus: 9,
        energyDelta: -6,
        stressDelta: 3,
      },
    ],
  },
  {
    id: 'studio_dead_mic',
    title: 'Micro cài áo hết pin giữa cảnh',
    prompt: 'Đèn báo pin micro chớp đỏ liên tục ngay đoạn cao trào kịch bản.',
    allowedContexts: ['studio_tripod'],
    options: [
      {
        id: 'drama_silent_mime',
        label: '🎬 Quay luôn làm hậu trường: Diễn kịch câm + lồng tiếng tấu hài',
        hint: 'Lưu Source Drama độc lạ (+Stress)',
        scoreBonus: 24,
        energyDelta: -5,
        stressDelta: 5,
        filmAsDrama: true,
      },
      {
        id: 'swap_battery',
        label: '🔋 Thay pin dự phòng rồi quay tiếp',
        hint: 'Chuẩn chỉnh',
        scoreBonus: 16,
        energyDelta: -3,
        stressDelta: 1,
      },
      {
        id: 'camera_mic',
        label: '📷 Dùng tạm mic máy ảnh',
        hint: 'Âm hơi vang',
        scoreBonus: 7,
        energyDelta: -1,
        stressDelta: 2,
      },
    ],
  },
  {
    id: 'studio_light_flicker',
    title: 'Đèn softbox chớp tắt bất thường',
    prompt: 'Bóng đèn studio nhấp nháy khiến khung hình tối sáng liên tục.',
    allowedContexts: ['studio_tripod'],
    options: [
      {
        id: 'drama_horror_vibe',
        label: '🎬 Quay luôn làm hậu trường: Đổi giọng kể chuyện “phòng quay ma ám”',
        hint: 'Source Drama bắt mắt (+Stress)',
        scoreBonus: 25,
        energyDelta: -4,
        stressDelta: 5,
        filmAsDrama: true,
      },
      {
        id: 'fix_cable',
        label: '🔌 Cắm lại dây nguồn đèn cho chắc',
        hint: 'An toàn',
        scoreBonus: 15,
        energyDelta: -3,
        stressDelta: 1,
      },
      {
        id: 'use_window',
        label: '🪟 Mở rèm lấy ánh sáng tự nhiên',
        hint: 'Đỡ tốn sức',
        scoreBonus: 10,
        energyDelta: -1,
        stressDelta: 0,
      },
    ],
  },

  // ---- kitchen ----
  {
    id: 'kitchen_spicy_choke',
    title: 'Ăn cay sặc sụa trước máy quay',
    prompt: 'Miếng ớt siêu cay khiến bạn ho sặc sụa, nước mắt giàn giụa!',
    allowedContexts: ['kitchen'],
    allowedNiches: ['mukbang', 'cooking'],
    options: [
      {
        id: 'drama_keep_rolling',
        label: '🎬 Quay luôn làm hậu trường: Để nguyên máy quay cảnh “đỏ mặt tìm sữa”',
        hint: 'Source Drama chân thật, dễ nổ view (+Stress)',
        scoreBonus: 28,
        energyDelta: -6,
        stressDelta: 6,
        filmAsDrama: true,
      },
      {
        id: 'drink_milk',
        label: '🥛 Uống sữa lấy lại bình tĩnh rồi quay tiếp',
        hint: 'Ổn định',
        scoreBonus: 15,
        energyDelta: -2,
        stressDelta: 1,
      },
      {
        id: 'skip_spicy',
        label: '✂️ Bỏ phần cay, cắt chuyển cảnh',
        hint: 'Giữ sức khỏe',
        scoreBonus: 6,
        energyDelta: 0,
        stressDelta: 0,
      },
    ],
  },
  {
    id: 'kitchen_smoke_pan',
    title: 'Chảo bốc khói nghi ngút trong bếp',
    prompt: 'Lửa hơi to làm mặt chảo xém cạnh và khói bay mù mịt khung hình!',
    allowedContexts: ['kitchen'],
    options: [
      {
        id: 'drama_chef_fail',
        label: '🎬 Quay luôn làm hậu trường: Tự nhận “đầu bếp phá bếp” đầy hài hước',
        hint: 'Tạo Source Drama dễ tạo bình luận (+Stress)',
        scoreBonus: 25,
        energyDelta: -5,
        stressDelta: 6,
        filmAsDrama: true,
      },
      {
        id: 'turn_down_heat',
        label: '🔥 Hạ lửa nhanh, mở quạt hút mùi cứu món',
        hint: 'Kịp thời',
        scoreBonus: 16,
        energyDelta: -4,
        stressDelta: 2,
      },
      {
        id: 'remake_dish',
        label: '🍳 Làm lại mẻ mới cho đẹp mắt',
        hint: 'Tốn sức nhưng chỉn chu',
        scoreBonus: 12,
        energyDelta: -9,
        stressDelta: 3,
      },
    ],
  },
  {
    id: 'kitchen_missing_spice',
    title: 'Hết gia vị quan trọng giữa buổi quay',
    prompt: 'Đang thuyết minh công thức thì phát hiện lọ sốt đã cạn đáy.',
    allowedContexts: ['kitchen'],
    options: [
      {
        id: 'drama_improv_recipe',
        label: '🎬 Quay luôn làm hậu trường: Chế công thức “tùy cơ ứng biến” cực liều',
        hint: 'Lưu Source Drama gây tranh luận',
        scoreBonus: 23,
        energyDelta: -3,
        stressDelta: 5,
        filmAsDrama: true,
      },
      {
        id: 'substitute_clean',
        label: '🧂 Dùng nguyên liệu thay thế hợp lý',
        hint: 'Khéo léo',
        scoreBonus: 16,
        energyDelta: -2,
        stressDelta: 1,
      },
      {
        id: 'pause_buy',
        label: '🏃 Chạy xuống tạp hóa mua gấp',
        hint: 'Mệt nhưng đúng bài',
        scoreBonus: 11,
        energyDelta: -7,
        stressDelta: 2,
      },
    ],
  },

  // ---- sofa ----
  {
    id: 'sofa_neighbor_drill',
    title: 'Hàng xóm khoan tường ngay lúc thu Podcast',
    prompt: 'Đang tâm sự sâu lắng trên sofa thì tiếng khoan tường dội vào mic!',
    allowedContexts: ['sofa'],
    options: [
      {
        id: 'drama_drill_beat',
        label: '🎬 Quay luôn làm hậu trường: Ghép tiếng khoan thành câu chuyện đời trọ',
        hint: 'Source Drama cực đời thường (+Stress)',
        scoreBonus: 26,
        energyDelta: -3,
        stressDelta: 5,
        filmAsDrama: true,
      },
      {
        id: 'wait_quiet',
        label: '⏳ Chờ 15 phút yên ắng rồi thu tiếp',
        hint: 'Âm thanh sạch',
        scoreBonus: 14,
        energyDelta: -4,
        stressDelta: 2,
      },
      {
        id: 'blanket_fort',
        label: '🛏️ Trùm chăn cách âm thu giọng',
        hint: 'Sáng tạo, hơi nóng',
        scoreBonus: 12,
        energyDelta: -5,
        stressDelta: 1,
      },
    ],
  },
  {
    id: 'sofa_cat_cameo',
    title: 'Boss mèo nhảy thẳng lên đùi che mic',
    prompt: 'Mèo cưng nằm đè lên kịch bản và kêu meo meo liên tục.',
    allowedContexts: ['sofa'],
    options: [
      {
        id: 'drama_cat_host',
        label: '🎬 Quay luôn làm hậu trường: Để boss mèo làm “đồng dẫn chương trình”',
        hint: 'Source Drama cưng xỉu, dễ kéo view',
        scoreBonus: 27,
        energyDelta: -2,
        stressDelta: -2,
        filmAsDrama: true,
      },
      {
        id: 'gently_move',
        label: '🐾 Nhẹ nhàng bế boss sang gối bên cạnh',
        hint: 'Giữ mạch nói',
        scoreBonus: 14,
        energyDelta: -1,
        stressDelta: 0,
      },
      {
        id: 'pause_pet',
        label: '❤️ Nghỉ tay vuốt ve một lát',
        hint: 'Thư giãn nhưng trôi nhịp',
        scoreBonus: 8,
        energyDelta: 0,
        stressDelta: -3,
      },
    ],
  },
  {
    id: 'sofa_shipper_bell',
    title: 'Chuông cửa shipper gọi giữa đoạn tâm sự',
    prompt: 'Điện thoại rung bần bật và tiếng gọi nhận hàng vang ngoài cửa.',
    allowedContexts: ['sofa'],
    options: [
      {
        id: 'drama_unbox_live',
        label: '🎬 Quay luôn làm hậu trường: Cầm máy ra mở cửa tạo cảnh đời thực',
        hint: 'Source Drama tự nhiên (+Stress nhẹ)',
        scoreBonus: 22,
        energyDelta: -3,
        stressDelta: 3,
        filmAsDrama: true,
      },
      {
        id: 'quick_pause',
        label: '⏸️ Tạm dừng nhận hàng rồi quay tiếp',
        hint: 'An toàn',
        scoreBonus: 14,
        energyDelta: -2,
        stressDelta: 1,
      },
      {
        id: 'ask_leave_door',
        label: '📱 Nhắn shipper để trước cửa',
        hint: 'Không đứt mạch',
        scoreBonus: 15,
        energyDelta: -1,
        stressDelta: 0,
      },
    ],
  },

  // ---- outdoor_trip ----
  {
    id: 'outdoor_sudden_rain',
    title: 'Trời đổ mưa rào bất chợt giữa chuyến đi',
    prompt: 'Đang quay cảnh ngoại cảnh cực đẹp thì mưa xối xả đổ xuống!',
    allowedContexts: ['outdoor_trip'],
    options: [
      {
        id: 'drama_rain_run',
        label: '🎬 Quay luôn làm hậu trường: Che máy chạy mưa tạo thước phim cảm xúc',
        hint: 'Tạo Source Drama điện ảnh & dễ Viral (+Stress)',
        scoreBonus: 28,
        energyDelta: -8,
        stressDelta: 5,
        filmAsDrama: true,
      },
      {
        id: 'cafe_shelter',
        label: '☕ Ghé quán ven đường trú mưa & quay chuyện đời',
        hint: 'Linh hoạt, nhẹ nhàng',
        scoreBonus: 17,
        energyDelta: -3,
        stressDelta: -1,
      },
      {
        id: 'pack_gear',
        label: '🎒 Cất máy chống nước, đợi tạnh hẳn',
        hint: 'Bảo vệ thiết bị',
        scoreBonus: 9,
        energyDelta: -4,
        stressDelta: 2,
      },
    ],
  },
  {
    id: 'outdoor_photobomb',
    title: 'Người dân địa phương bất ngờ vào khung hình',
    prompt: 'Một cô bán hàng rong vẫy tay cười tươi và bắt chuyện rất nhiệt tình!',
    allowedContexts: ['outdoor_trip'],
    options: [
      {
        id: 'drama_street_interview',
        label: '🎬 Quay luôn làm hậu trường: Phỏng vấn ngẫu hứng câu chuyện phố phường',
        hint: 'Source Drama giàu cảm xúc, hút fan cứng',
        scoreBonus: 27,
        energyDelta: -4,
        stressDelta: 2,
        filmAsDrama: true,
      },
      {
        id: 'wave_smile',
        label: '👋 Cười chào thân thiện rồi chuyển góc máy',
        hint: 'Tự nhiên',
        scoreBonus: 16,
        energyDelta: -2,
        stressDelta: 0,
      },
      {
        id: 'wait_empty',
        label: '⏳ Chờ đường vắng để quay lại góc sạch',
        hint: 'Tốn sức chờ',
        scoreBonus: 10,
        energyDelta: -6,
        stressDelta: 2,
      },
    ],
  },
  {
    id: 'outdoor_shop_closed',
    title: 'Địa điểm dự định quay bất ngờ đóng cửa',
    prompt: 'Đi đường xa tới nơi thì thấy biển “Hôm nay nghỉ bán” treo trước cửa!',
    allowedContexts: ['outdoor_trip'],
    allowedNiches: ['travel', 'mukbang', 'cooking', 'lifestyle'],
    options: [
      {
        id: 'drama_plan_b_adventure',
        label: '🎬 Quay luôn làm hậu trường: Biến thành thử thách “lạc đường tìm quán ẩn”',
        hint: 'Source Drama kịch tính, dễ lên xu hướng (+Stress)',
        scoreBonus: 26,
        energyDelta: -7,
        stressDelta: 6,
        filmAsDrama: true,
      },
      {
        id: 'nearby_spot',
        label: '🗺️ Chuyển sang địa điểm dự phòng gần đó',
        hint: 'Chắc chắn',
        scoreBonus: 15,
        energyDelta: -5,
        stressDelta: 2,
      },
      {
        id: 'shoot_broll_only',
        label: '🎥 Quay B-Roll đường phố xung quanh rồi về',
        hint: 'Đỡ mệt nhưng ít điểm nhấn',
        scoreBonus: 8,
        energyDelta: -3,
        stressDelta: 1,
      },
    ],
  },
];
