'use client'

import { useState } from "react";
import BrowserView from "@/components/BrowserView";

export default function Home() {
  const [selectedJob, setSelectedJob] = useState<{id: number, company: string, position: string, url: string, embeddable: boolean} | null>(null);

  const jobs = [
    { id: 1, company: "Greenhouse Job 1", position: "Position 4989893008", url: "https://boards.greenhouse.io/embed/job_app?token=4989893008&utm_source=jobright", embeddable: true },
    { id: 2, company: "Greenhouse Job 2", position: "Position 4606142005", url: "https://boards.greenhouse.io/embed/job_app?token=4606142005&utm_source=jobright", embeddable: true },
    { id: 3, company: "Zoom", position: "Software Engineer - Chat Integrations", url: "https://zoom.wd5.myworkdayjobs.com/Zoom/job/San-Jose-CA/Software-Engineer---Chat-Integrations_R17767?source=jobright", embeddable: false },
  ];

  return (
    <main className="h-screen w-full flex bg-gray-50">
      {/* Left side - Job List */}
      <div className="w-80 h-full border-r border-gray-200 overflow-y-auto bg-white shadow-lg">
        <div className="p-4">
          <h1 className="text-2xl font-bold mb-6 text-gray-800">Job Tracker</h1>
          <div className="space-y-3">
            {jobs.map((job) => (
              <button
                key={job.id}
                onClick={() => setSelectedJob(job)}
                className={`w-full text-left p-4 rounded-lg transition-all ${
                  selectedJob?.id === job.id
                    ? "bg-blue-500 text-white shadow-md" 
                    : "bg-gray-50 hover:bg-gray-100 text-gray-800"
                }`}
              >
                <div className="font-semibold text-sm">{job.position}</div>
                <div className={`text-xs mt-1 ${selectedJob?.id === job.id ? "text-blue-100" : "text-gray-500"}`}>
                  {job.company}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
      
      {/* Right side - Application Form */}
      <div className="flex-1 h-full flex flex-col relative">
        {selectedJob ? (
          <>
            {/* Top bar with controls */}
            <div className="p-4 bg-white border-b border-gray-200 flex items-center justify-between shadow-sm">
              <div className="flex-1 mr-4">
                <h2 className="font-semibold text-gray-800">{selectedJob.position}</h2>
                <p className="text-sm text-gray-500">{selectedJob.company}</p>
              </div>
              <div className="flex gap-2">
                <button 
                  onClick={() => window.open(selectedJob.url, '_blank', 'width=1200,height=800')}
                  className="px-4 py-2 bg-blue-500 text-white text-sm rounded-lg hover:bg-blue-600 transition-colors"
                >
                  Open in Popup
                </button>
                <button 
                  onClick={() => setSelectedJob(null)}
                  className="px-4 py-2 bg-gray-200 text-gray-700 text-sm rounded-lg hover:bg-gray-300 transition-colors"
                >
                  Close
                </button>
              </div>
            </div>

            {/* Browser/Iframe container */}
            <div className="flex-1 relative bg-white">
              {selectedJob.embeddable ? (
                <iframe 
                  src={selectedJob.url}
                  className="w-full h-full border-none"
                  title="Job Application"
                  sandbox="allow-same-origin allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox"
                />
              ) : (
                <BrowserView url={selectedJob.url} />
              )}
            </div>
          </>
        ) : (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <div className="text-6xl mb-4">📋</div>
              <p className="text-gray-400 text-lg">Select a job to start applying</p>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
