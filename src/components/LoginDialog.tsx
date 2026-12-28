import { useEffect, useRef, useState, type FormEvent } from 'react'
import { login } from '../api'
import { Field } from './Field'

type Props = {
  onSuccess: () => void
  onClose: () => void
}

export function LoginDialog({ onSuccess, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)

  // showModal, а не атрибут open: браузер сам затемнит страницу, удержит фокус и закроет по Esc
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (checking || !password) return

    setChecking(true)
    setError('')
    try {
      await login(password)
      onSuccess()
    } catch (e) {
      setError((e as Error).message)
      setChecking(false)
    }
  }

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="login-title" onCancel={onClose}>
      <form className="form" onSubmit={handleSubmit}>
        <h2 id="login-title" className="panel__title">
          Вход для управления складом
        </h2>
        <Field label="Пароль" error={error}>
          <input
            className="input"
            type="password"
            autoComplete="current-password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <div className="form__row">
          <button type="submit" className="btn btn--primary" disabled={checking || !password}>
            {checking ? 'Проверяю…' : 'Войти'}
          </button>
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Отмена
          </button>
        </div>
      </form>
    </dialog>
  )
}
