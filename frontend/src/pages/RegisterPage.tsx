import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { translateApiError } from '../api/client';
import { FormField } from '../components/FormField';
import { ErrorBanner } from '../components/StatusFeedback';
import { useAuth } from '../context/useAuth';
import { usePageTitle } from '../hooks/usePageTitle';

const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(80, 'Full name must be at most 80 characters.'),
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password must be at most 128 characters.'),
});

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  usePageTitle('Create account');
  const { register: registerAccount } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    mode: 'onBlur',
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      await registerAccount(values);
      navigate('/', { replace: true });
    } catch (err) {
      setServerError(translateApiError(err));
    }
  };

  return (
    <div className="mx-auto max-w-md py-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Create account</h1>
        <p className="mt-1 text-sm text-slate-600">
          Register to browse upcoming events and book tickets.
        </p>

        {serverError ? (
          <div className="mt-4">
            <ErrorBanner message={serverError} />
          </div>
        ) : null}

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 flex flex-col gap-5">
          <FormField id="register-name" label="Full name" required error={errors.name?.message}>
            {(a11y) => (
              <input
                {...a11y}
                type="text"
                autoComplete="name"
                enterKeyHint="next"
                required
                className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900 shadow-2xs transition focus:border-indigo-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-600 aria-[invalid=true]:border-rose-500"
                {...register('name')}
              />
            )}
          </FormField>

          <FormField
            id="register-email"
            label="Email address"
            required
            error={errors.email?.message}
          >
            {(a11y) => (
              <input
                {...a11y}
                type="email"
                autoComplete="username"
                spellCheck={false}
                enterKeyHint="next"
                required
                className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900 shadow-2xs transition focus:border-indigo-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-600 aria-[invalid=true]:border-rose-500"
                {...register('email')}
              />
            )}
          </FormField>

          <FormField
            id="register-password"
            label="Password"
            required
            hint="At least 8 characters."
            error={errors.password?.message}
          >
            {(a11y) => (
              <div className="relative">
                <input
                  {...a11y}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  enterKeyHint="done"
                  required
                  className="min-h-11 w-full rounded-lg border border-slate-300 bg-white py-2 pl-3.5 pr-16 text-base text-slate-900 shadow-2xs transition focus:border-indigo-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-600 aria-[invalid=true]:border-rose-500"
                  {...register('password')}
                />
                <button
                  type="button"
                  aria-pressed={showPassword}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-1.5 right-1.5 rounded-md px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-600"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            )}
          </FormField>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            {isSubmitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-semibold text-indigo-600 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            Sign in
          </Link>
        </p>
      </section>
    </div>
  );
}
