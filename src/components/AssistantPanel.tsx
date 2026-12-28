import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { askAssistant } from '../api'
import type { AssistantAnswer } from '../data/products'

const MAX_QUESTION = 500

// «Спросите склад»: вопрос на обычном языке, ответ собирает сервер из find_products —
// помощник не придумывает цены и остатки сам, только то, что реально нашлось
export function AssistantPanel() {
  const [question, setQuestion] = useState('')
  const [asking, setAsking] = useState(false)
  const [result, setResult] = useState<AssistantAnswer | null>(null)
  const [error, setError] = useState('')

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const q = question.trim()
    if (!q || asking) return

    setAsking(true)
    setError('')
    try {
      const answer = await askAssistant(q)
      setResult(answer)
    } catch (err) {
      setError((err as Error).message)
      setResult(null)
    } finally {
      setAsking(false)
    }
  }

  return (
    <form className="form" onSubmit={handleSubmit}>
      <label className="field">
        <span className="field__label">Вопрос про склад</span>
        <textarea
          className="input"
          rows={2}
          maxLength={MAX_QUESTION}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Например: есть обеденные столы дешевле 100000?"
        />
      </label>

      <button type="submit" className="btn btn--primary" disabled={asking || !question.trim()}>
        {asking ? 'Спрашиваю…' : '✅ Спросить'}
      </button>

      {error && (
        <p className="form__error" role="alert">
          {error}
        </p>
      )}

      {result && (
        <div className="assistant__answer">
          <p>{result.answer}</p>

          {result.products.length > 0 && (
            <ul className="list">
              {result.products.map((p) => (
                <li key={p.id} className="list__item">
                  <Link to={`/product/${p.id}`}>{p.name}</Link>
                  <span className="muted small">
                    {' '}
                    · {p.price.toLocaleString('ru-RU')} ₸ · остаток {p.stock}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {result.log && (
            <p className="assistant__log muted small">
              Вызов: {result.log.function}({JSON.stringify(result.log.args)}) → найдено{' '}
              {result.log.count}
            </p>
          )}
        </div>
      )}
    </form>
  )
}
