import type { Metadata } from "next";
import { Suspense } from "react";
import { CategoryManager } from "@/components/settings/category-manager";
import { ProfileForm } from "@/components/settings/profile-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/server/auth/dal";
import { listCategoriesWithUsage } from "@/server/services/category.service";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Manage your profile, currency and categories." />

      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
          <CardDescription>Your name and the currency amounts are shown in.</CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<FormSkeleton />}>
            <ProfileSection />
          </Suspense>
        </CardContent>
      </Card>

      <Card id="categories" className="scroll-mt-20">
        <CardHeader>
          <CardTitle>Categories</CardTitle>
          <CardDescription>
            Organize transactions into categories. Deleting a category that is in use moves its
            transactions to another category of the same type.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<CategoriesSkeleton />}>
            <CategoriesSection />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  );
}

async function ProfileSection() {
  const user = await getCurrentUser();
  return <ProfileForm user={{ name: user.name, email: user.email, currency: user.currency }} />;
}

async function CategoriesSection() {
  const user = await getCurrentUser();
  const categories = await listCategoriesWithUsage(user.id);
  return <CategoryManager categories={categories} />;
}

function FormSkeleton() {
  return (
    <div className="grid max-w-xl gap-4" aria-busy="true" aria-label="Loading profile">
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} className="grid gap-1.5">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-9" />
        </div>
      ))}
      <Skeleton className="h-9 w-28" />
    </div>
  );
}

function CategoriesSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-2" aria-busy="true" aria-label="Loading categories">
      {Array.from({ length: 2 }, (_, column) => (
        <div key={column} className="space-y-2">
          <Skeleton className="h-8 w-40" />
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} className="h-14" />
          ))}
        </div>
      ))}
    </div>
  );
}
