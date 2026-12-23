import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { extractApiError } from '../api/client';
import { useAuth } from '../hooks/useAuth';
import { AuthLayout } from '../layouts/AuthLayout';

const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters.')
      .max(120, 'Full name must be 120 characters or fewer.'),
    email: z
      .string()
      .trim()
      .min(1, 'Email address is required.')
      .email('Enter a valid email address.'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .max(128, 'Password must be 128 characters or fewer.'),
    confirmPassword: z.string().min(1, 'Confirm your password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setFormError(null);
    try {
      await registerUser(
        values.name.trim(),
        values.email.trim(),
        values.password,
      );
      navigate('/', { replace: true });
    } catch (error) {
      const parsed = extractApiError(
        error,
        'Unable to create account. Please try again.',
      );
      setFormError(parsed.message);
    }
  };

  return (
    <AuthLayout
      title="Create account"
      subtitle="New accounts start as standard operators. An administrator can grant admin access later."
      footer={
        <>
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-medium text-primary underline underline-offset-4 hover:text-primary-hover"
          >
            Sign in
          </Link>
        </>
      }
    >
      {formError ? (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-danger-ink"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-danger"
            aria-hidden="true"
          />
          <span>{formError}</span>
        </div>
      ) : null}

      <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label
            htmlFor="register-name"
            className="mb-1.5 block text-[13px] font-medium text-ink"
          >
            Full name
          </label>
          <input
            id="register-name"
            type="text"
            autoComplete="name"
            placeholder="Alex Rivera"
            aria-invalid={Boolean(errors.name)}
            {...register('name')}
            className={`h-10 w-full rounded-md border bg-white px-3 text-sm text-ink placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 ${
              errors.name
                ? 'border-danger focus:border-danger focus:ring-danger/20'
                : 'border-line-strong focus:border-primary focus:ring-primary/15'
            }`}
          />
          {errors.name ? (
            <p className="mt-1.5 text-xs text-danger">{errors.name.message}</p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="register-email"
            className="mb-1.5 block text-[13px] font-medium text-ink"
          >
            Email address
          </label>
          <input
            id="register-email"
            type="email"
            autoComplete="email"
            placeholder="name@company.com"
            aria-invalid={Boolean(errors.email)}
            {...register('email')}
            className={`h-10 w-full rounded-md border bg-white px-3 text-sm text-ink placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 ${
              errors.email
                ? 'border-danger focus:border-danger focus:ring-danger/20'
                : 'border-line-strong focus:border-primary focus:ring-primary/15'
            }`}
          />
          {errors.email ? (
            <p className="mt-1.5 text-xs text-danger">{errors.email.message}</p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="register-password"
            className="mb-1.5 block text-[13px] font-medium text-ink"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="register-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              aria-invalid={Boolean(errors.password)}
              {...register('password')}
              className={`h-10 w-full rounded-md border bg-white pl-3 pr-10 text-sm text-ink placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 ${
                errors.password
                  ? 'border-danger focus:border-danger focus:ring-danger/20'
                  : 'border-line-strong focus:border-primary focus:ring-primary/15'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-muted hover:text-ink focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
          {errors.password ? (
            <p className="mt-1.5 text-xs text-danger">
              {errors.password.message}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="register-confirm-password"
            className="mb-1.5 block text-[13px] font-medium text-ink"
          >
            Confirm password
          </label>
          <input
            id="register-confirm-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Re-enter password"
            aria-invalid={Boolean(errors.confirmPassword)}
            {...register('confirmPassword')}
            className={`h-10 w-full rounded-md border bg-white px-3 text-sm text-ink placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 ${
              errors.confirmPassword
                ? 'border-danger focus:border-danger focus:ring-danger/20'
                : 'border-line-strong focus:border-primary focus:ring-primary/15'
            }`}
          />
          {errors.confirmPassword ? (
            <p className="mt-1.5 text-xs text-danger">
              {errors.confirmPassword.message}
            </p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-white transition-colors hover:bg-primary-hover focus:outline-none focus:ring-2 focus:ring-primary/35 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Creating account...
            </>
          ) : (
            'Create account'
          )}
        </button>
      </form>
    </AuthLayout>
  );
}
