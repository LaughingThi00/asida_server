export const SUBMISSION_COOKIE = 'dateu_sub';
export const SUBMISSION_COOKIE_MAX_AGE_SECONDS = 30 * 24 * 3600;
export const PAYMENT_PURPOSE = 'dating_match_fee';
export const CONSENT_VERSION = '2026-12';
export const PHOTO_SLOTS = [1, 2, 3] as const;
export const PHOTO_PURPOSE = 'dating_photo';
export const PHOTO_MIMES = ['image/jpeg', 'image/png', 'image/webp'];
export const DEFAULT_MATCHING_FEE_VND = 500_000;
export const MIN_MATCHING_FEE_VND = 1_000;
export const MAX_MATCHING_FEE_VND = 100_000_000;
export const FEE_CONFIG_KEY = 'DATEU_MATCHING_FEE_VND';
export const MIN_AGE = 18;

export const LOCALES = ['vi', 'en', 'zh'] as const;
export type Locale = (typeof LOCALES)[number];

export enum Origin {
  Vietnamese = 'vietnamese',
  Foreigner = 'foreigner',
}
export enum Gender {
  Male = 'male',
  Female = 'female',
}
export enum Intimacy {
  Yes = 'yes',
  No = 'no',
  Unsure = 'unsure',
}
export enum SubmissionStatus {
  Draft = 'draft',
  PendingPayment = 'pending_payment',
  Paid = 'paid',
  Approved = 'approved',
  Rejected = 'rejected',
  Matched = 'matched',
}
/** Statuses an admin may pair. */
export const MATCHABLE_STATUSES = [
  SubmissionStatus.Paid,
  SubmissionStatus.Approved,
  SubmissionStatus.Matched,
];

type Province = { code: string; vi: string; en: string; zh: string };
const p = (code: string, vi: string, en: string, zh: string): Province => ({ code, vi, en, zh });

/** The 63 provincial-level units, the Vietnamese administrative layout before the 2025 mergers. */
export const PROVINCES: readonly Province[] = [
  p('ha-noi', 'Hà Nội', 'Hanoi', '河内'),
  p('ho-chi-minh', 'TP. Hồ Chí Minh', 'Ho Chi Minh City', '胡志明市'),
  p('hai-phong', 'Hải Phòng', 'Hai Phong', '海防'),
  p('da-nang', 'Đà Nẵng', 'Da Nang', '岘港'),
  p('can-tho', 'Cần Thơ', 'Can Tho', '芹苴'),
  p('an-giang', 'An Giang', 'An Giang', '安江'),
  p('ba-ria-vung-tau', 'Bà Rịa - Vũng Tàu', 'Ba Ria - Vung Tau', '巴地头顿'),
  p('bac-giang', 'Bắc Giang', 'Bac Giang', '北江'),
  p('bac-kan', 'Bắc Kạn', 'Bac Kan', '北干'),
  p('bac-lieu', 'Bạc Liêu', 'Bac Lieu', '薄辽'),
  p('bac-ninh', 'Bắc Ninh', 'Bac Ninh', '北宁'),
  p('ben-tre', 'Bến Tre', 'Ben Tre', '槟椥'),
  p('binh-dinh', 'Bình Định', 'Binh Dinh', '平定'),
  p('binh-duong', 'Bình Dương', 'Binh Duong', '平阳'),
  p('binh-phuoc', 'Bình Phước', 'Binh Phuoc', '平福'),
  p('binh-thuan', 'Bình Thuận', 'Binh Thuan', '平顺'),
  p('ca-mau', 'Cà Mau', 'Ca Mau', '金瓯'),
  p('cao-bang', 'Cao Bằng', 'Cao Bang', '高平'),
  p('dak-lak', 'Đắk Lắk', 'Dak Lak', '得乐'),
  p('dak-nong', 'Đắk Nông', 'Dak Nong', '得农'),
  p('dien-bien', 'Điện Biên', 'Dien Bien', '奠边'),
  p('dong-nai', 'Đồng Nai', 'Dong Nai', '同奈'),
  p('dong-thap', 'Đồng Tháp', 'Dong Thap', '同塔'),
  p('gia-lai', 'Gia Lai', 'Gia Lai', '嘉莱'),
  p('ha-giang', 'Hà Giang', 'Ha Giang', '河江'),
  p('ha-nam', 'Hà Nam', 'Ha Nam', '河南省'),
  p('ha-tinh', 'Hà Tĩnh', 'Ha Tinh', '河静'),
  p('hai-duong', 'Hải Dương', 'Hai Duong', '海阳'),
  p('hau-giang', 'Hậu Giang', 'Hau Giang', '后江'),
  p('hoa-binh', 'Hòa Bình', 'Hoa Binh', '和平'),
  p('hung-yen', 'Hưng Yên', 'Hung Yen', '兴安'),
  p('khanh-hoa', 'Khánh Hòa', 'Khanh Hoa', '庆和'),
  p('kien-giang', 'Kiên Giang', 'Kien Giang', '坚江'),
  p('kon-tum', 'Kon Tum', 'Kon Tum', '昆嵩'),
  p('lai-chau', 'Lai Châu', 'Lai Chau', '莱州'),
  p('lam-dong', 'Lâm Đồng', 'Lam Dong', '林同'),
  p('lang-son', 'Lạng Sơn', 'Lang Son', '谅山'),
  p('lao-cai', 'Lào Cai', 'Lao Cai', '老街'),
  p('long-an', 'Long An', 'Long An', '隆安'),
  p('nam-dinh', 'Nam Định', 'Nam Dinh', '南定'),
  p('nghe-an', 'Nghệ An', 'Nghe An', '义安'),
  p('ninh-binh', 'Ninh Bình', 'Ninh Binh', '宁平'),
  p('ninh-thuan', 'Ninh Thuận', 'Ninh Thuan', '宁顺'),
  p('phu-tho', 'Phú Thọ', 'Phu Tho', '富寿'),
  p('phu-yen', 'Phú Yên', 'Phu Yen', '富安'),
  p('quang-binh', 'Quảng Bình', 'Quang Binh', '广平'),
  p('quang-nam', 'Quảng Nam', 'Quang Nam', '广南'),
  p('quang-ngai', 'Quảng Ngãi', 'Quang Ngai', '广义'),
  p('quang-ninh', 'Quảng Ninh', 'Quang Ninh', '广宁'),
  p('quang-tri', 'Quảng Trị', 'Quang Tri', '广治'),
  p('soc-trang', 'Sóc Trăng', 'Soc Trang', '朔庄'),
  p('son-la', 'Sơn La', 'Son La', '山罗'),
  p('tay-ninh', 'Tây Ninh', 'Tay Ninh', '西宁'),
  p('thai-binh', 'Thái Bình', 'Thai Binh', '太平'),
  p('thai-nguyen', 'Thái Nguyên', 'Thai Nguyen', '太原'),
  p('thanh-hoa', 'Thanh Hóa', 'Thanh Hoa', '清化'),
  p('thua-thien-hue', 'Thừa Thiên Huế', 'Thua Thien Hue', '承天顺化'),
  p('tien-giang', 'Tiền Giang', 'Tien Giang', '前江'),
  p('tra-vinh', 'Trà Vinh', 'Tra Vinh', '茶荣'),
  p('tuyen-quang', 'Tuyên Quang', 'Tuyen Quang', '宣光'),
  p('vinh-long', 'Vĩnh Long', 'Vinh Long', '永隆'),
  p('vinh-phuc', 'Vĩnh Phúc', 'Vinh Phuc', '永福'),
  p('yen-bai', 'Yên Bái', 'Yen Bai', '安沛'),
];
export const PROVINCE_CODES: ReadonlySet<string> = new Set(PROVINCES.map((x) => x.code));
export const provinceLabel = (code: string, locale: Locale): string =>
  PROVINCES.find((x) => x.code === code)?.[locale] ?? code;
