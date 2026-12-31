import Button from '@/components/ui/Button';
import AuthScreen from '../_parts/AuthScreen';
import { FormMessage } from '../_parts/Field';

// What /auth/confirm-new-email shows, one screen per state. Presentational (the
// page keeps the state and sends the request), so the dev story can show each one.

export type ConfirmState = 'ready' | 'sign_in' | 'done' | 'invalid' | 'taken';

const HEADER = { title: 'Parent email', backHref: '/parent/dashboard?view=manage', backLabel: 'Back to the parent dashboard' };

export interface ConfirmNewEmailViewProps {
  state: ConfirmState;
  /** The new email, once the change is made. */
  email?: string | null;
  /** Where "Sign in" comes back to (this page with its link). */
  signInHref: string;
  saving?: boolean;
  error?: string | null;
  onConfirm?: () => void;
}

export default function ConfirmNewEmailView({ state, email, signInHref, saving = false, error = null, onConfirm }: ConfirmNewEmailViewProps) {
  if (state === 'done') {
    return (
      <AuthScreen
        {...HEADER}
        icon="check"
        iconTone="success"
        heading="Your email is changed"
        line={email ? `From now on you sign in with ${email}, and progress emails go there.` : 'From now on you sign in with your new email.'}
      >
        <Button full href="/parent/dashboard?view=manage">Go to my dashboard</Button>
      </AuthScreen>
    );
  }

  if (state === 'invalid') {
    return (
      <AuthScreen
        {...HEADER}
        icon="clock"
        heading="This link has run out"
        line="The link works once, for one day, and only for the account that asked for it. You can ask for a new one from your dashboard."
      >
        <Button full href="/parent/dashboard?view=manage">Go to my dashboard</Button>
      </AuthScreen>
    );
  }

  if (state === 'taken') {
    return (
      <AuthScreen
        {...HEADER}
        icon="mail"
        heading="That email is already in use"
        line="Another parent account uses this email now, so we left your email as it was."
      >
        <Button full href="/parent/dashboard?view=manage">Go to my dashboard</Button>
      </AuthScreen>
    );
  }

  if (state === 'sign_in') {
    return (
      <AuthScreen
        {...HEADER}
        icon="parent"
        heading="Sign in to finish"
        line="Sign in to your parent account with your current email, then this page opens again."
      >
        <Button full href={signInHref}>Sign in</Button>
      </AuthScreen>
    );
  }

  return (
    <AuthScreen
      {...HEADER}
      icon="mail"
      heading="Use this email for your account?"
      line="You'll sign in with this new email, and progress emails will go to it."
    >
      <div className="space-y-4">
        <FormMessage>{error}</FormMessage>
        <Button full loading={saving} onClick={onConfirm}>Yes, use this email</Button>
      </div>
    </AuthScreen>
  );
}
