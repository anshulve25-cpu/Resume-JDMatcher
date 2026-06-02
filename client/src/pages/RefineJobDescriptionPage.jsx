import React, { useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";

const API_URL = "/api";

export default function RefineJobDescriptionPage() {
  const [jobDescription, setJobDescription] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!jobDescription.trim()) {
      setError("Please enter a job description.");
      return;
    }

    setError("");
    setLoading(true);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("job_description", jobDescription);

      const response = await axios.post(`${API_URL}/refine-jd`, formData);
      const data = response.data;

      setResult({
        refined_jd: data.refined_jd || "No refined job description returned.",
      });
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.detail || "An error occurred. Check that the backend is running.");
    } finally {
      setLoading(false);
    }
  };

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

        <h1 className="text-3xl font-extrabold text-white drop-shadow-lg mb-6">
          Refine Job Description
        </h1>

        <form onSubmit={handleSubmit} className="space-y-6 text-left">
          <div>
            <label className="block text-white font-medium mb-2">Job Description:</label>
            <textarea
  value={jobDescription}
  onChange={(e) => setJobDescription(e.target.value)}
  rows={6}
  placeholder="Paste the job description you want to refine..."
  style={{ width: '100%', boxSizing: 'border-box' }}
/>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-6 rounded-full font-bold transition-all duration-300 text-sm shadow-lg
              disabled:bg-gray-500 disabled:cursor-not-allowed bg-yellow-400 hover:bg-yellow-300 text-gray-900"
          >
            {loading ? "Refining..." : "Refine Job Description"}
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
          <h2 className="text-lg font-bold mb-4 text-yellow-300">Refined Job Description</h2>
          <div className="text-gray-200 whitespace-pre-wrap leading-relaxed">
            {result.refined_jd}
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}