import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { ProfileForm, PasswordForm } from "@/components/account/profile-forms";

export const metadata: Metadata = {
  title: "Profile & password",
  robots: { index: false, follow: true },
};

export default async function ProfilePage() {
  const user = await requireUser("/account/profile");
  const profile = await db.orm.public.CustomerProfile.where({ userId: user.id }).first();

  return (
    <div>
      <div className="border-b border-border pb-5">
        <p className="eyebrow">Account settings</p>
        <h1 className="mt-2 font-display text-[30px] leading-tight text-forest sm:text-[36px]">
          Profile & password
        </h1>
        <p className="mt-1.5 max-w-xl text-sm leading-7 text-muted-foreground">
          Keep your contact details current so delivery updates and receipts reach you.
        </p>
      </div>

      <div className="mt-6 space-y-5">
        <ProfileForm
          initial={{
            name: user.name,
            email: user.email,
            phone: user.phone ?? "",
            marketingOptIn: Boolean(profile?.marketingOptIn),
          }}
        />
        <PasswordForm />
      </div>
    </div>
  );
}
