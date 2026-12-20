import { validateInquiry } from './inquiry-core'

const root = document.querySelector<HTMLElement>('[data-inquiry-root]')
if (root) {
  const channel = document.getElementById('inq-channel') as HTMLSelectElement
  const contact = document.getElementById('inq-contact') as HTMLInputElement
  const budget = document.getElementById('inq-budget') as HTMLSelectElement
  const useCase = document.getElementById('inq-case') as HTMLInputElement
  const hp = document.getElementById('inq-hp') as HTMLInputElement
  const submit = document.getElementById('inq-submit') as HTMLButtonElement
  const status = document.getElementById('inq-status')!
  const endpoint = root.dataset.apiUrl || '/token/api/inquiry'

  submit.onclick = async () => {
    const payload = {
      contactChannel: channel.value,
      contactValue: contact.value,
      monthlyBudget: budget.value,
      intent: root.dataset.intent || 'enterprise',
      useCase: useCase.value,
      sourcePath: location.pathname,
      website: hp.value,
    }
    const checked = validateInquiry(payload)
    if (!checked.ok) {
      status.textContent = checked.error
      return
    }
    submit.disabled = true
    status.textContent = '正在提交咨询…'
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean
        ticketId?: string
        error?: string
        message?: string
      }
      if (!res.ok || !data.ok) {
        status.textContent = data.error || '提交未成功，请检查填写内容或稍后重试。'
        return
      }
      contact.value = ''
      useCase.value = ''
      status.textContent = `${data.message || '已收到您的咨询。'} 咨询单号：${data.ticketId || ''}`
    } catch {
      status.textContent = '网络请求异常，请检查网络或直接前往 api.capy.top 控制台。'
    } finally {
      submit.disabled = false
    }
  }
}
