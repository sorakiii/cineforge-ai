import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import ProjectListPage from './pages/ProjectListPage';
import ProjectDetailPage from './pages/ProjectDetailPage';
import SegmentFrameWorkspacePage from './pages/SegmentFrameWorkspacePage';
import SegmentVideoWorkspacePage from './pages/SegmentVideoWorkspacePage';
import MainLayout from './components/common/MainLayout';

function App() {
  return (
    <BrowserRouter>
      <MainLayout>
        <Routes>
          <Route path="/" element={<ProjectListPage />} />
          <Route path="/projects" element={<Navigate to="/" replace />} />
          <Route path="/projects/:id" element={<ProjectDetailPage />} />
          <Route path="/projects/:id/segments/:segmentId/frame-workspace" element={<SegmentFrameWorkspacePage />} />
          <Route path="/projects/:id/segments/:segmentId/video-workspace" element={<SegmentVideoWorkspacePage />} />
        </Routes>
      </MainLayout>
    </BrowserRouter>
  );
}

export default App;
