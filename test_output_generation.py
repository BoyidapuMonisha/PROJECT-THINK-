#!/usr/bin/env python3
"""
Test Output Generation Script
Generates and tests the output format for submission evaluation
"""

import json
import requests
from datetime import datetime

class OutputGenerator:
    def __init__(self, base_url="http://localhost:8000"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        
    def generate_sample_output(self, submission_id="S103", plagiarism_risk="22%", 
                              feedback_summary="The explanation lacks depth in section 2.",
                              score=68):
        """Generate sample output in the expected format"""
        output = {
            "submission_id": submission_id,
            "plagiarism_risk": plagiarism_risk,
            "feedback_summary": feedback_summary,
            "score": score,
            "timestamp": datetime.now().isoformat(),
            "status": "success"
        }
        return output
    
    def test_evaluation_output(self, submission_id):
        """Test the evaluation endpoint and capture output"""
        try:
            response = requests.get(
                f"{self.api_url}/submissions/{submission_id}",
                headers={"Authorization": "Bearer test-token"}
            )
            
            if response.status_code == 200:
                submission = response.json()
                
                output = {
                    "submission_id": submission.get("id"),
                    "plagiarism_risk": f"{submission.get('plagiarism_score', 0)}%",
                    "feedback_summary": submission.get("feedback", "No feedback available"),
                    "score": submission.get("score", 0),
                    "timestamp": datetime.now().isoformat(),
                    "status": "evaluated" if submission.get("status") == "evaluated" else "pending"
                }
                return output
            else:
                return {"error": f"Failed to get submission: {response.status_code}"}
        except Exception as e:
            return {"error": str(e)}
    
    def save_output_to_file(self, output, filename="output_log.json"):
        """Save output to JSON file"""
        try:
            with open(filename, 'w') as f:
                json.dump(output, f, indent=2)
            return f"Output saved to {filename}"
        except Exception as e:
            return f"Error saving output: {str(e)}"

def main():
    print("=" * 60)
    print("SUBMISSION EVALUATION OUTPUT GENERATOR")
    print("=" * 60)
    
    generator = OutputGenerator()
    
    # Generate expected output
    print("\n1. EXPECTED OUTPUT FORMAT:")
    print("-" * 60)
    
    expected_output = generator.generate_sample_output()
    print(json.dumps(expected_output, indent=2))
    
    # Save to file
    print("\n2. SAVING OUTPUT:")
    print("-" * 60)
    
    result = generator.save_output_to_file(expected_output)
    print(result)
    
    # Display output fields
    print("\n3. OUTPUT FIELDS:")
    print("-" * 60)
    for key, value in expected_output.items():
        print(f"  • {key}: {value}")
    
    # Generate multiple sample outputs
    print("\n4. BATCH OUTPUT GENERATION:")
    print("-" * 60)
    
    batch_outputs = [
        generator.generate_sample_output("S101", "15%", "Excellent work!", 85),
        generator.generate_sample_output("S102", "45%", "Needs improvement in analysis", 62),
        generator.generate_sample_output("S103", "22%", "The explanation lacks depth in section 2.", 68),
        generator.generate_sample_output("S104", "8%", "Outstanding submission with clear insights", 92),
    ]
    
    print(f"Generated {len(batch_outputs)} sample outputs:")
    for output in batch_outputs:
        print(f"  • {output['submission_id']}: Score {output['score']}, Plagiarism {output['plagiarism_risk']}")
    
    # Save batch to file
    with open("batch_outputs.json", 'w') as f:
        json.dump(batch_outputs, f, indent=2)
    
    print(f"\nBatch outputs saved to batch_outputs.json")
    
    print("\n" + "=" * 60)
    print("OUTPUT GENERATION COMPLETE")
    print("=" * 60)

if __name__ == "__main__":
    main()
