import { Intimacy, provinceLabel, type Locale } from './dating.constants.js';

type Mail = { subject: string; text: string };
type Person = {
  nickname?: string | undefined;
  gender?: string | undefined;
  birthYear?: number | undefined;
  province?: string | undefined;
  bio?: string | undefined;
  email?: string | undefined;
  phone?: string | undefined;
  intimacy?: Intimacy | string | undefined;
};

const asLocale = (value: string): Locale => (value === 'en' || value === 'zh' ? value : 'vi');

const labels = {
  vi: {
    nickname: 'Biệt danh',
    gender: 'Giới tính',
    male: 'Nam',
    female: 'Nữ',
    birthYear: 'Năm sinh',
    province: 'Nơi ở',
    bio: 'Giới thiệu',
    email: 'Email',
    phone: 'Điện thoại',
  },
  en: {
    nickname: 'Nickname',
    gender: 'Gender',
    male: 'Male',
    female: 'Female',
    birthYear: 'Year of birth',
    province: 'Location',
    bio: 'About',
    email: 'Email',
    phone: 'Phone',
  },
  zh: {
    nickname: '昵称',
    gender: '性别',
    male: '男',
    female: '女',
    birthYear: '出生年份',
    province: '所在地',
    bio: '简介',
    email: '邮箱',
    phone: '电话',
  },
} as const;

function describe(person: Person, locale: Locale): string {
  const l = labels[locale];
  const rows = [
    `${l.nickname}: ${person.nickname ?? ''}`,
    `${l.gender}: ${person.gender === 'female' ? l.female : l.male}`,
    `${l.birthYear}: ${person.birthYear ?? ''}`,
    `${l.province}: ${provinceLabel(person.province ?? '', locale)}`,
    `${l.bio}: ${person.bio ?? ''}`,
    `${l.email}: ${person.email ?? ''}`,
    ...(person.phone ? [`${l.phone}: ${person.phone}`] : []),
  ];
  return rows.join('\n');
}

export function matchMail(localeRaw: string, partner: Person): Mail {
  const locale = asLocale(localeRaw);
  const body = describe(partner, locale);
  if (locale === 'en')
    return {
      subject: 'Dateu: we found a match for you',
      text: `Good news. We matched you with a partner.\n\n${body}\n\nYou can contact them directly using the details above. Please follow Vietnamese law and stay safe: never send money to someone you have not met.\n\nDateu`,
    };
  if (locale === 'zh')
    return {
      subject: 'Dateu：我们为您找到了匹配对象',
      text: `好消息，我们为您匹配到了一位对象。\n\n${body}\n\n您可以通过以上联系方式直接联系对方。请遵守越南法律，注意安全：未见面前切勿向对方转账。\n\nDateu`,
    };
  return {
    subject: 'Dateu: chúng tôi đã tìm được người phù hợp với bạn',
    text: `Tin vui, chúng tôi đã ghép đôi bạn với một đối tác.\n\n${body}\n\nBạn có thể liên hệ trực tiếp qua thông tin trên. Hãy tuân thủ pháp luật Việt Nam và giữ an toàn: không chuyển tiền cho người chưa gặp mặt.\n\nDateu`,
  };
}

export function receivedMail(localeRaw: string, nickname: string): Mail {
  const locale = asLocale(localeRaw);
  if (locale === 'en')
    return {
      subject: 'Dateu: payment received',
      text: `Hi ${nickname},\n\nWe received your payment and your profile. We will email you as soon as we find a match.\n\nDateu`,
    };
  if (locale === 'zh')
    return {
      subject: 'Dateu：已收到付款',
      text: `${nickname}，您好，\n\n我们已收到您的付款和资料。找到匹配对象后会第一时间通过邮件通知您。\n\nDateu`,
    };
  return {
    subject: 'Dateu: đã nhận thanh toán',
    text: `Chào ${nickname},\n\nChúng tôi đã nhận được thanh toán và hồ sơ của bạn. Khi có người phù hợp, chúng tôi sẽ gửi email cho bạn ngay.\n\nDateu`,
  };
}

export function adminNewSubmissionMail(nickname: string, id: string): Mail {
  return {
    subject: `Dateu: new paid profile (${nickname})`,
    text: `A new paid profile was submitted.\n\nNickname: ${nickname}\nID: ${id}\nOpen: ${process.env.WEB_URL}/admin/submissions\n`,
  };
}
