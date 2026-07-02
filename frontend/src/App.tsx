import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./lib/auth";
import { AUTH_DISABLED } from "./lib/config";
import Layout from "./components/Layout";
import { Spinner } from "./components/common";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Orders from "./pages/Orders";
import OrderReport from "./pages/OrderReport";
import Settings from "./pages/Settings";
import UsersPage from "./pages/Users";
import StatsPage from "./pages/Stats";
import PublicLayout from "./layouts/PublicLayout";
import GenerateLanding from "./pages/generate/GenerateLanding";
import PlanReview from "./pages/generate/PlanReview";
import GenerationList from "./pages/generate/GenerationList";
import GenerationProgress from "./pages/generate/GenerationProgress";
import V2Landing from "./pages/generate-v2/V2Landing";
import V2Research from "./pages/generate-v2/V2Research";
import V2Sources from "./pages/generate-v2/V2Sources";
import V2SourcesVerification from "./pages/generate-v2/V2SourcesVerification";
import V2Knowledge from "./pages/generate-v2/V2Knowledge";
import V2EvidencePacks from "./pages/generate-v2/V2EvidencePacks";
import V2ResearchReadiness from "./pages/generate-v2/V2ResearchReadiness";
import V2Plan from "./pages/generate-v2/V2Plan";
import V2Writing from "./pages/generate-v2/V2Writing";
import V2Generation from "./pages/generate-v2/V2Generation";
import V2Execution from "./pages/generate-v2/V2Execution";
import V2WriterPlatform from "./pages/generate-v2/V2WriterPlatform";
import V2Runtime from "./pages/generate-v2/V2Runtime";
import V2Writer from "./pages/generate-v2/V2Writer";
import V2WriterQuality from "./pages/generate-v2/V2WriterQuality";
import V2PipelineMonitor from "./pages/generate-v2/V2PipelineMonitor";
import V2ProductionValidation from "./pages/generate-v2/V2ProductionValidation";
import V2ContinuousLearning from "./pages/generate-v2/V2ContinuousLearning";
import V2OptimizationAdmin from "./pages/generate-v2/V2OptimizationAdmin";
import V2Result from "./pages/generate-v2/V2Result";
import type { ReactNode } from "react";

function Protected({ children, admin }: { children: ReactNode; admin?: boolean }) {
  const { user, loading } = useAuth();
  if (!AUTH_DISABLED && loading)
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="h-8 w-8 text-brand-400" />
      </div>
    );
  if (!AUTH_DISABLED && !user) return <Navigate to="/login" replace />;
  if (admin && user && user.role !== "admin") return <Navigate to="/" replace />;
  return <Layout>{children}</Layout>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/generate" element={<PublicLayout />}>
        <Route index element={<GenerateLanding />} />
        <Route path=":id/plan" element={<PlanReview />} />
        <Route path="works" element={<GenerationList />} />
        <Route path="works-all" element={<GenerationList all />} />
        <Route path=":id/progress" element={<GenerationProgress />} />
      </Route>
      <Route path="/generate/v2" element={<PublicLayout />}>
        <Route index element={<V2Landing />} />
        <Route path=":id/research" element={<V2Research />} />
        <Route path=":id/sources/verification" element={<V2SourcesVerification />} />
        <Route path=":id/knowledge" element={<V2Knowledge />} />
        <Route path=":id/evidence-packs" element={<V2EvidencePacks />} />
        <Route path=":id/research/readiness" element={<V2ResearchReadiness />} />
        <Route path=":id/sources" element={<V2Sources />} />
        <Route path=":id/plan" element={<V2Plan />} />
        <Route path=":id/writing" element={<V2Writing />} />
        <Route path=":id/generation" element={<V2Generation />} />
        <Route path=":id/execution" element={<V2Execution />} />
        <Route path=":id/writer-platform" element={<V2WriterPlatform />} />
        <Route path="writer-platform" element={<V2WriterPlatform />} />
        <Route path="runtime" element={<V2Runtime />} />
        <Route path=":id/writer" element={<V2Writer />} />
        <Route path="writer-quality" element={<V2WriterQuality />} />
        <Route path="production-validation" element={<V2ProductionValidation />} />
        <Route path="continuous-learning" element={<V2ContinuousLearning />} />
        <Route path="optimization-admin" element={<V2OptimizationAdmin />} />
        <Route path=":id/pipeline" element={<V2PipelineMonitor />} />
        <Route path=":id/result" element={<V2Result />} />
        <Route path="demo/research" element={<V2Research />} />
        <Route path="demo/plan" element={<V2Plan />} />
        <Route path="demo/generation" element={<V2Generation />} />
        <Route path="demo/result" element={<V2Result />} />
      </Route>
      <Route path="/login" element={AUTH_DISABLED ? <Navigate to="/" replace /> : <Login />} />
      <Route path="/" element={<Protected><Dashboard /></Protected>} />
      <Route path="/orders" element={<Protected><Orders /></Protected>} />
      <Route path="/orders/:id" element={<Protected><OrderReport /></Protected>} />
      <Route path="/stats" element={<Protected admin><StatsPage /></Protected>} />
      <Route path="/users" element={<Protected admin><UsersPage /></Protected>} />
      <Route path="/settings" element={<Protected admin><Settings /></Protected>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
