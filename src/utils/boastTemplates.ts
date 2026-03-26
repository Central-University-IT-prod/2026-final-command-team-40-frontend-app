const templates = [
  (goal: string, amount: string, fi: number) =>
    `Отложил ${amount}₽ на «${goal}» и получил +${fi} FI! Кто со мной?`,
  (goal: string, amount: string, fi: number) =>
    `+${amount}₽ в копилку «${goal}»! Мой FinIndex вырос на ${fi} - маленькие шаги решают`,
  (goal: string, amount: string, fi: number) =>
    `Цель «${goal}» стала ближе на ${amount}₽. +${fi} FI в копилку прогресса!`,
  (goal: string, amount: string, fi: number) =>
    `${amount}₽ отложено, +${fi} FI заработано. «${goal}» - я иду к тебе!`,
  (goal: string, amount: string, fi: number) =>
    `Ещё ${amount}₽ к цели «${goal}»! +${fi} FI - дисциплина рулит`,
]

const zeroFiTemplates = [
  (goal: string, amount: string) =>
    `Отложил ${amount}₽ на «${goal}»! Главное - привычка, результат придёт`,
  (goal: string, amount: string) =>
    `+${amount}₽ в копилку «${goal}»! Стабильность - суперсила`,
  (goal: string, amount: string) =>
    `Цель «${goal}» ближе на ${amount}₽. Каждый рубль на счету!`,
]

export function generateBoastText(goal: string, amount: number, fi: number): string {
  const amountStr = amount.toLocaleString('ru-RU')
  if (fi <= 0) {
    return zeroFiTemplates[Math.floor(Math.random() * zeroFiTemplates.length)](goal, amountStr)
  }
  return templates[Math.floor(Math.random() * templates.length)](goal, amountStr, fi)
}
