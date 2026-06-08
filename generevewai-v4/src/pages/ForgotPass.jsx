import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import Button from '../components/ui/Button'
import Input  from '../components/ui/Input'

export default function ForgotPass() {
  const { resetPassword } = useAuth()
  const [email,   setEmail]   = useState('')
  const [loading, setLoading] = useState(false)
  const [sent,    setSent]    = useState(false)
  const [error,   setError]   = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true); setError('')
    try {
      await resetPassword(email)
      setSent(true)
    } catch (err) {
      setError(err.message.replace('Firebase: ', ''))
    } finally { setLoading(false) }
  }

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="text-5xl mb-3">🔐</div>
          <h1 className="text-2xl font-bold text-text">Reset Password</h1>
          <p className="text-text3 text-sm mt-1">We'll send you a reset link</p>
        </div>
        <div className="bg-bg2 border border-border rounded-2xl p-6">
          {sent ? (
            <div className="text-center py-4">
              <div className="text-4xl mb-3">📧</div>
              <p className="text-green2 font-semibold mb-2">Email sent!</p>
              <p className="text-text3 text-sm">Check your inbox for the reset link.</p>
              <Link to="/login" className="mt-4 inline-block text-primary2 text-sm hover:underline">
                Back to login
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && <p className="text-red text-sm">{error}</p>}
              <Input label="Email" type="email" placeholder="your@email.com"
                value={email} onChange={(e) => setEmail(e.target.value)} />
              <Button type="submit" loading={loading} className="w-full">
                Send Reset Link
              </Button>
              <p className="text-center text-sm text-text3">
                <Link to="/login" className="text-primary2 hover:underline">Back to login</Link>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
