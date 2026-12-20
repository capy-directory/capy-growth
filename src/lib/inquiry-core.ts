export const contactChannels = ['wechat', 'email', 'telegram', 'phone'] as const
export type ContactChannel = (typeof contactChannels)[number]

export const budgetTiers = [
  'under_100',
  '100_500',
  '500_2000',
  'over_2000',
  'aff_partner',
] as const
export type BudgetTier = (typeof budgetTiers)[number]

export const inquiryIntents = ['enterprise', 'trial', 'aff', 'support'] as const
export type InquiryIntent = (typeof inquiryIntents)[number]

export const trackEvents = [
  'click_console',
  'click_register',
  'open_enterprise',
  'open_aff',
  'submit_inquiry',
  'calc_estimate',
] as const
export type TrackEvent = (typeof trackEvents)[number]

export interface InquiryInput {
  contactChannel: ContactChannel
  contactValue: string
  monthlyBudget: BudgetTier
  intent: InquiryIntent
  useCase?: string
  sourcePath?: string
  website?: string
}

export interface ValidatedInquiry {
  contactChannel: ContactChannel
  contactValue: string
  monthlyBudget: BudgetTier
  intent: InquiryIntent
  useCase: string
  sourcePath: string
}

const SECRET_LIKE =
  /sk-ant-[A-Za-z0-9_-]{12,}|sk-[A-Za-z0-9_-]{16,}|gh[ps]_[A-Za-z0-9]{16,}|github_pat_[A-Za-z0-9_]{16,}|AIza[0-9A-Za-z_-]{24,}|AKIA[0-9A-Z]{16}|eyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{10,}/i

export function containsSecretLike(text: string): boolean {
  return SECRET_LIKE.test(text)
}

export function sanitizeSourcePath(raw: unknown): string {
  if (typeof raw !== 'string') return '/'
  const trimmed = raw.trim()
  if (/^\/[a-z0-9/_-]{0,140}$/i.test(trimmed) && !trimmed.includes('..') && !trimmed.startsWith('//')) {
    return trimmed
  }
  return '/'
}

export function validateInquiry(raw: unknown): { ok: true; data: ValidatedInquiry; honeypot?: false } | { ok: true; honeypot: true } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: '请求格式无效' }
  }
  const obj = raw as Record<string, unknown>
  if (typeof obj.website === 'string' && obj.website.trim().length > 0) {
    return { ok: true, honeypot: true }
  }
  const channel = obj.contactChannel
  if (typeof channel !== 'string' || !(contactChannels as readonly string[]).includes(channel)) {
    return { ok: false, error: '请选择有效的联系方式类型' }
  }
  const budget = obj.monthlyBudget
  if (typeof budget !== 'string' || !(budgetTiers as readonly string[]).includes(budget)) {
    return { ok: false, error: '请选择月度用量或合作档位' }
  }
  const intent = obj.intent
  if (typeof intent !== 'string' || !(inquiryIntents as readonly string[]).includes(intent)) {
    return { ok: false, error: '咨询类型无效' }
  }
  if (typeof obj.contactValue !== 'string') {
    return { ok: false, error: '请填写联系方式' }
  }
  const contactValue = obj.contactValue.trim()
  if (contactValue.length < 3 || contactValue.length > 120 || /[\r\n\0-\x1f\x7f]/.test(contactValue)) {
    return { ok: false, error: '联系方式长度须为 3–120 字符且不含换行' }
  }
  if (containsSecretLike(contactValue)) {
    return { ok: false, error: '请勿在联系方式中粘贴 API Key 或令牌' }
  }
  if (channel === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactValue)) {
    return { ok: false, error: '请输入有效的邮箱地址' }
  }
  const useCase = typeof obj.useCase === 'string' ? obj.useCase.trim().slice(0, 400) : ''
  if (/[\0-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(useCase) || containsSecretLike(useCase)) {
    return { ok: false, error: '需求说明含非法字符或疑似密钥，请移除后提交' }
  }
  return {
    ok: true,
    honeypot: false,
    data: {
      contactChannel: channel as ContactChannel,
      contactValue,
      monthlyBudget: budget as BudgetTier,
      intent: intent as InquiryIntent,
      useCase,
      sourcePath: sanitizeSourcePath(obj.sourcePath),
    },
  }
}

export function validateTrackPayload(raw: unknown): {
  ok: true
  event: TrackEvent
  path: string
  tag: string
} | { ok: false } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false }
  const obj = raw as Record<string, unknown>
  if (typeof obj.event !== 'string' || !(trackEvents as readonly string[]).includes(obj.event)) {
    return { ok: false }
  }
  const path = sanitizeSourcePath(obj.path)
  const rawTag = typeof obj.tag === 'string' ? obj.tag.trim() : ''
  const tag = /^[a-z0-9._-]{0,48}$/i.test(rawTag) ? rawTag : ''
  return { ok: true, event: obj.event as TrackEvent, path, tag }
}

export const budgetLabels: Record<BudgetTier, string> = {
  under_100: '个人 / 测试（<$100/月）',
  '100_500': '高频开发者（$100–$500/月）',
  '500_2000': '成长团队（$500–$2,000/月）',
  over_2000: '企业高并发（$2,000+/月）',
  aff_partner: '博主 / 社区 AFF 返佣合作',
}

export const channelLabels: Record<ContactChannel, string> = {
  wechat: '微信号',
  email: '工作邮箱',
  telegram: 'Telegram',
  phone: '手机号',
}
