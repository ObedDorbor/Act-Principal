import { Link } from "wouter";
import { GraduationCap } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center py-24 space-y-4 text-center">
      <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center">
        <GraduationCap className="w-8 h-8 text-muted-foreground" />
      </div>
      <h1 className="text-3xl font-bold text-foreground">404</h1>
      <p className="text-muted-foreground">This page doesn't exist.</p>
      <Link href="/" className="text-sm text-primary hover:underline">Back to home</Link>
    </div>
  );
}
