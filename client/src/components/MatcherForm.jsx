import React, { useState, useRef, useEffect } from "react";
import axios from "axios";
import { gsap } from "gsap";
import { useGoogleLogin } from "@react-oauth/google";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";

const API_URL = "/api";

export default function MatcherForm() {
  const [resumeFile, setResumeFile] = useState(null);
  const [resumeName, setResumeName] = useState("");
  const [driveFileId, setDriveFileId] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [accessToken, setAccessToken] = useState(null);

  const percentageRef = useRef(null);
  const verdictRef = useRef(null);
  const progressBarRef = useRef(null);

  const googleLogin = useGoogleLogin({
    onSuccess: (codeResponse) => {
      setAccessToken(codeResponse.access_token);
    },
    onError: (errorResponse) => {
      console.error(errorResponse);
      setError("Failed to get Google access token. Please log in again.");
    },
    scope: "https://www.googleapis.com/auth/drive.readonly",
  });

  // Load Google Picker API
  useEffect(() => {
    if (!document.getElementById("google-picker-api-script")) {
      const script = document.createElement("script");
      script.id = "google-picker-api-script";
      script.src = "https://apis.google.com/js/api.js";
      script.onload = () => {
        window.gapi.load("picker", () => {
          console.log("Google Picker API loaded");
        });
      };
      document.body.appendChild(script);
    }
  }, []);

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      setResumeFile(file);
      setResumeName(file.name);
      setDriveFileId("");
    }
  };

  const handleDriveClick = () => {
    if (!accessToken) {
      googleLogin();
      return;
    }

    const view = new window.google.picker.DocsView()
      .setIncludeFolders(true)
      .setSelectFolderEnabled(false)
      .setMimeTypes("application/pdf");

    const picker = new window.google.picker.PickerBuilder()
      .setOAuthToken(accessToken)
      .addView(view)
      .setCallback((data) => {
        if (data.action === window.google.picker.Action.PICKED) {
          const file = data.docs[0];
          setDriveFileId(file.id);
          setResumeName(file.name);
          setResumeFile(null);
        }
      })
      .build();

    picker.setVisible(true);
  };

  // FIX: was missing e.preventDefault() check + button had no type
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!jobDescription.trim()) {
      setError("Please provide a job description.");
      return;
    }
    if (!resumeFile && !driveFileId) {
      setError("Please upload a resume PDF or select one from Google Drive.");
      return;
    }
    if (driveFileId && !accessToken) {
      setError("Please log in with Google to use Drive.");
      return;
    }

    setLoading(true);
    setError("");
    setResult(null);

    const formData = new FormData();
    formData.append("job_description", jobDescription);

    if (resumeFile) {
      formData.append("resume", resumeFile);
    } else if (driveFileId) {
      formData.append("drive_file_id", driveFileId);
      formData.append("token", accessToken);
    }

    try {
      const response = await axios.post(`${API_URL}/match`, formData);
      const data = response.data;
      data.analysis = data.analysis?.trim() || "No details provided.";
      data.verdict = data.verdict?.trim() || "No verdict";
      data.match_percentage = typeof data.match_percentage === "number" ? data.match_percentage : 0;
      setResult(data);
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.detail || "An error occurred. Check that the backend is running.");
    } finally {
      setLoading(false);
    }
  };

  // Animations
  useEffect(() => {
    if (result && percentageRef.current && progressBarRef.current && verdictRef.current) {
      gsap.fromTo(
        percentageRef.current,
        { innerText: 0 },
        { innerText: result.match_percentage, duration: 1.5, snap: { innerText: 1 } }
      );
      gsap.fromTo(verdictRef.current, { opacity: 0, y: -20 }, { opacity: 1, y: 0, duration: 1 });
      gsap.fromTo(progressBarRef.current, { width: "0%" }, { width: `${result.match_percentage}%`, duration: 1.5 });
    }
  }, [result]);

  return (
    <motion.div
      initial={{ opacity: 0, x: -100 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 100 }}
      transition={{ duration: 0.5 }}
      className="min-h-screen flex flex-col items-center justify-start py-12 bg-cover bg-center"
      style={{ backgroundImage: "url('/bg.jpg')" }}
    >
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white/15 backdrop-blur-lg shadow-2xl rounded-2xl p-10 w-full max-w-lg text-center border border-white/30 relative"
      >
        <Link to="/" className="text-gray-300 hover:text-white absolute top-4 left-4 text-sm">
          ← Back to Home
        </Link>

        <h1 className="text-3xl font-extrabold text-white drop-shadow-lg mb-6">Resume Matcher</h1>

        {/* FIX: wrap in form so Enter key and submit work properly */}
        <form onSubmit={handleSubmit} className="space-y-6 text-left">
          {/* Local Upload */}
          <div>
            <label className="block text-gray-100 font-medium mb-2">Upload Resume (PDF):</label>
            <input
  type="file"
  accept="application/pdf"
  onChange={handleFileSelect}
  style={{ width: '100%', boxSizing: 'border-box' }}
/>
            {resumeFile && resumeName && (
              <p className="text-gray-200 mt-2 text-sm">Selected: {resumeName}</p>
            )}
          </div>

          {/* Google Drive */}
          <div>
            <label className="block text-gray-100 font-medium mb-2">Or select from Google Drive:</label>
            <button
              type="button"
              onClick={handleDriveClick}
              className="py-2 px-5 rounded-full font-bold text-sm shadow-lg bg-yellow-400 hover:bg-yellow-300 text-gray-900 transition-all"
            >
              {accessToken ? "Pick from Drive" : "Login with Google & Pick from Drive"}
            </button>
            {driveFileId && (
              <p className="text-gray-200 mt-2 text-sm">Selected Drive file: {resumeName}</p>
            )}
          </div>

          {/* Job Description */}
          <div>
            <label className="block text-white font-medium mb-2">Job Description:</label>
            <textarea
  value={jobDescription}
  onChange={(e) => setJobDescription(e.target.value)}
  rows={5}
  placeholder="Paste the job description here..."
  style={{ width: '100%', boxSizing: 'border-box' }}
/>
          </div>

          {/* FIX: button type="submit" so form submission works */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-6 rounded-full font-bold transition-all duration-300 text-sm shadow-lg
              disabled:bg-gray-500 disabled:cursor-not-allowed bg-yellow-400 hover:bg-yellow-300 text-gray-900"
          >
            {loading ? "Matching..." : "Match Resume"}
          </button>
        </form>

        {error && <p className="text-red-300 mt-4 text-sm">{error}</p>}
      </motion.div>

      {/* Results */}
      {result && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-8 p-8 rounded-2xl bg-white/15 backdrop-blur-lg shadow-2xl text-left text-white border border-white/30 w-full max-w-lg"
        >
          <h2 className="text-lg font-bold mb-4 text-yellow-300">Match Result</h2>

          <div className="mb-4">
            <p>
              <strong>Match:</strong>{" "}
              <span ref={percentageRef}>{result.match_percentage}</span>%
            </p>
            <div className="w-full bg-gray-700 rounded-full h-3 mt-2">
              <div
                ref={progressBarRef}
                className="bg-yellow-400 h-3 rounded-full"
                style={{ width: "0%" }}
              />
            </div>
          </div>

          <p>
            <strong>Verdict:</strong>{" "}
            <span ref={verdictRef}>{result.verdict}</span>
          </p>

          <p className="mt-4">
            <strong>Analysis:</strong>
            <br />
            <span className="text-gray-200">{result.analysis}</span>
          </p>
        </motion.div>
      )}
    </motion.div>
  );
}