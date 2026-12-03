'use client';
import { RouterProvider, useRoute } from '@/lib/router';
import { StoreProvider } from '@/lib/store';
import { LocalSync } from '@/lib/localSync';
import { Shell } from '@/components/Shell';
import { Home } from './Home';
import { AdminApp, AdminProvider } from './admin/Admin';
import { ArticleView, InterviewsIndex, NewsIndex, NotFound } from './news';
import { DealDetail, DealsIndex, ProjectDetail, ProjectsIndex } from './projects-deals';
import {
  OpportunitiesIndex, OpportunityDetail, RequirementDetail, RequirementsIndex, SubmitOpportunity, SubmitRequirement, TenderDetail, TendersIndex,
} from './opportunities';
import { DirectoryIndex, InstitutionProfile, OrgProfile } from './directory';
import { CountryPage, IntelligenceIndex } from './intelligence';
import { EnquireHub, EnquiryPage, NewsletterPage } from './enquire';
import { MarketMonitor, SearchPage, SectorIndex, SectorPage } from './discover';

/** Route table mirrors the PRD v1.1 sitemap (section 5). */
function Frame() {
  const { parts } = useRoute();
  if (parts[0] === 'admin') return <AdminApp />;
  return <Shell><Routes /></Shell>;
}

function Routes() {
  const { parts, path } = useRoute();
  const [a, b, c] = parts;
  switch (a) {
    case undefined: return <Home />;
    case 'news': return b === 'topic' && c ? <NewsIndex key={path} topicSlugParam={c} /> : b ? <ArticleView key={b} slug={b} /> : <NewsIndex key={path} />;
    case 'projects': return b ? <ProjectDetail key={b} slug={b} /> : <ProjectsIndex />;
    case 'deals': return b ? <DealDetail key={b} slug={b} /> : <DealsIndex />;
    case 'opportunities':
      if (!b) return <OpportunitiesIndex key="all" />;
      if (b === 'submit') return <SubmitOpportunity />;
      if (b === 'category') return <OpportunitiesIndex key={c} category={c} />;
      if (b === 'requirements') return c === 'submit' ? <SubmitRequirement /> : c ? <RequirementDetail key={c} refId={c} /> : <RequirementsIndex />;
      if (b === 'tenders') return c ? <TenderDetail key={c} slug={c} /> : <TendersIndex />;
      return <OpportunityDetail key={b} refId={b} />;
    case 'intelligence': return b === 'monitor' ? <MarketMonitor key={path} /> : b ? <ArticleView key={b} slug={b} /> : <IntelligenceIndex />;
    case 'monitor': return <MarketMonitor key={path} />;
    case 'search': return <SearchPage key={path} />;
    case 'sector': return b ? <SectorPage key={b} slug={b} /> : <SectorIndex />;
    case 'markets':
    case 'country': return b ? <CountryPage key={b} iso={b} /> : <IntelligenceIndex />;
    case 'directory': return <DirectoryIndex key={path} />;
    case 'org': return b ? <OrgProfile key={b} slug={b} /> : <DirectoryIndex />;
    case 'institution': return b ? <InstitutionProfile key={b} slug={b} /> : <DirectoryIndex />;
    case 'interviews': return b ? <ArticleView key={b} slug={b} /> : <InterviewsIndex />;
    case 'newsletter': return <NewsletterPage />;
    case 'enquire': return b ? <EnquiryPage key={path} kind={b} /> : <EnquireHub />;
    default: return <NotFound />;
  }
}

export function App() {
  return (
    <StoreProvider>
      <LocalSync>
        <RouterProvider>
          <AdminProvider><Frame /></AdminProvider>
        </RouterProvider>
      </LocalSync>
    </StoreProvider>
  );
}
