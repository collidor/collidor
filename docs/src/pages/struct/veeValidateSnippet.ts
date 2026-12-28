// Kept out of BridgesView.vue: Vite's dependency scan treats a line-leading
// `import ... from 'vee-validate'` inside a .vue script as a real import.
export const veeValidateSnippet = `import { s, toVeeValidateSchema } from '@collidor/struct'
import { useForm } from 'vee-validate'

const Login = s.struct({
  email: s.string().email(),
  password: s.string().min(8),
})

// Struct schemas are already Standard Schema, so this works as-is:
useForm({ validationSchema: Login })

// toVeeValidateSchema() returns an explicit typed schema ({ __type: 'standard', schema, raw, validate })
const typed = toVeeValidateSchema(Login)
const { errors, handleSubmit } = useForm({ validationSchema: typed })

// validate() always resolves; errors are grouped per dotted path
await typed.validate({ email: 'nope', password: 'short' })
// { errors: [{ path: 'email', errors: ['Invalid email address'] }, { path: 'password', errors: [...] }] }
await typed.validate({ email: 'a@b.co', password: 'longenough' })
// { value: { email: 'a@b.co', password: 'longenough' }, errors: [] }`;
