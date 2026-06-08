import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import Button from '../components/ui/Button'
import Input  from '../components/ui/Input'

export default function Register() {
  const { register, signInGoogle } = useAuth()
  const navigate = useNavigate()
  const [form,    setForm]    = useState({ name: '', email: '', password: '', confirm: '' })
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (form.password !== form.confirm) { setError('Passwords do not match'); return }
    if (form.password.length < 6)       { setError('Password must be at least 6 characters'); return }
    setError(''); setLoading(true)
    try {
      await register(form.email, form.password, form.name)
      navigate('/')
    } catch (err) {
      setError(err.message.replace('Firebase: ', ''))
    } finally { setLoading(false) }
  }

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-14 h-14 gradient-bg rounded-2xl flex items-center
            justify-center text-white text-2xl font-bold mx-auto mb-3">G</div>
          <h1 className="text-2xl font-bold gradient-text">Create Account</h1>
          <p className="text-text3 text-sm mt-1">Join thousands of students</p>
        </div>
        <div className="bg-bg2 border border-border rounded-2xl p-6">
          {error && (
            <div className="mb-4 p-3 bg-red/10 border border-red/30 rounded-lg
              text-red text-sm">{error}</div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input label="Display Name" placeholder="Your name" value={form.name}     onChange={set('name')} />
            <Input label="Email"        type="email"            placeholder="you@email.com" value={form.email}    onChange={set('email')} />
            <Input label="Password"     type="password"         placeholder="Min 6 characters" value={form.password} onChange={set('password')} />
            <Input label="Confirm Password" type="password"     placeholder="Repeat password" value={form.confirm}  onChange={set('confirm')} />
            <Button type="submit" loading={loading} className="w-full">
              Create Free Account
            </Button>
          </form>
          <div className="my-4 flex items-center gap-3">
            <div className="flex-1 h-px bg-border"/>
            <span className="text-xs text-text3">or</span>
            <div className="flex-1 h-px bg-border"/>
          </div>
          <Button variant="secondary" onClick={() => signInGoogle().then(() => navigate('/'))} className="w-full">
            <span>🔵</span> Sign up with Google
          </Button>
          <p className="text-center text-sm text-text3 mt-4">
            Have an account?{' '}
            <Link to="/login" className="text-primary2 hover:underline font-medium">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
