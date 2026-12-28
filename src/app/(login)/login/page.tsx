import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Logo } from "@/components/logo";
import { DemoForm } from "./demo-form";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Masuk · MyMoney" };

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>
            <h1>
              <Logo />
            </h1>
          </CardTitle>
          <CardDescription>Masuk, atau coba demonya.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <LoginForm />
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            atau
            <span className="h-px flex-1 bg-border" />
          </div>
          <DemoForm />
        </CardContent>
      </Card>
    </main>
  );
}
