import Header from './../components/landingPage/Header'
import Hero from './../components/landingPage/Hero'
import WorkspaceDemo from './../components/landingPage/WorkspaceDemo'
import AgentWorkflowSection from './../components/landingPage/AgentWorkflowSection'
import AgentWorkplaceSection from './../components/landingPage/AgentWorkplaceSection'
import BenchmarkComparison from './../components/landingPage/BenchmarkComparison'
import FaqSection from './../components/landingPage/FaqSection'
import AgentScroller from './../components/landingPage/AgentScroller'
import BlogFeature from './../components/landingPage/BlogFeature'
import ChannelAppPreview from './../components/landingPage/ChannelAppPreview'
import QelvianFooter from './../components/landingPage/QelvianFooter'
import FloatingChatBar from './../components/landingPage/FloatingChatBar'

export default function Home() {
    return (
        <div className='h-[300vh]'>
            <Header />
            <FloatingChatBar />
            <Hero />
            <WorkspaceDemo />
            <AgentWorkflowSection />
            <AgentWorkplaceSection />
            <BenchmarkComparison />
            <FaqSection />
            <AgentScroller />
            <BlogFeature />
            <ChannelAppPreview />
            <QelvianFooter />
        </div>
    );
}