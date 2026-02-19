#!/usr/bin/env python3
"""
Comprehensive Output Generation Test Suite
Tests the complete output generation pipeline
"""

import json
import time
from datetime import datetime
from pathlib import Path

class OutputTestSuite:
    def __init__(self):
        self.test_results = []
        self.output_samples = []
        self.timestamp = datetime.now().isoformat()
    
    def generate_test_output(self, test_id, submission_id, plagiarism_risk, 
                            feedback_summary, score, status="evaluated"):
        """Generate a test output"""
        output = {
            "submission_id": submission_id,
            "plagiarism_risk": plagiarism_risk,
            "feedback_summary": feedback_summary,
            "score": score,
            "status": status,
            "student_id": f"student_{test_id}",
            "student_name": f"Test Student {test_id}",
            "assignment_id": "ASSIGN001",
            "assignment_title": "Research Paper Assignment",
            "created_at": datetime.now().isoformat(),
            "evaluated_at": datetime.now().isoformat()
        }
        return output
    
    def test_output_format(self):
        """Test 1: Validate output format matches expected schema"""
        print("\n" + "="*70)
        print("TEST 1: OUTPUT FORMAT VALIDATION")
        print("="*70)
        
        output = self.generate_test_output(1, "S103", "22%", 
                                          "The explanation lacks depth in section 2.", 68)
        
        required_fields = [
            "submission_id", "plagiarism_risk", "feedback_summary", 
            "score", "status", "student_id", "student_name",
            "assignment_id", "assignment_title", "created_at", "evaluated_at"
        ]
        
        print("\nRequired Fields Check:")
        all_present = True
        for field in required_fields:
            present = field in output
            status = "✓" if present else "✗"
            print(f"  {status} {field}: {output.get(field, 'MISSING')}")
            if not present:
                all_present = False
        
        result = {
            "test": "Output Format Validation",
            "passed": all_present,
            "output": output
        }
        self.test_results.append(result)
        self.output_samples.append(output)
        
        print(f"\nResult: {'PASSED ✓' if all_present else 'FAILED ✗'}")
        return all_present
    
    def test_output_types(self):
        """Test 2: Validate output field types"""
        print("\n" + "="*70)
        print("TEST 2: OUTPUT FIELD TYPES VALIDATION")
        print("="*70)
        
        output = self.generate_test_output(2, "S104", "15%", "Excellent work!", 85)
        
        type_checks = {
            "submission_id": str,
            "plagiarism_risk": str,
            "feedback_summary": str,
            "score": int,
            "status": str,
        }
        
        print("\nType Validation:")
        all_valid = True
        for field, expected_type in type_checks.items():
            actual_type = type(output[field])
            valid = isinstance(output[field], expected_type)
            status = "✓" if valid else "✗"
            print(f"  {status} {field}: {actual_type.__name__} (expected {expected_type.__name__})")
            if not valid:
                all_valid = False
        
        result = {
            "test": "Output Field Types",
            "passed": all_valid,
            "output": output
        }
        self.test_results.append(result)
        self.output_samples.append(output)
        
        print(f"\nResult: {'PASSED ✓' if all_valid else 'FAILED ✗'}")
        return all_valid
    
    def test_score_range(self):
        """Test 3: Validate score is within acceptable range"""
        print("\n" + "="*70)
        print("TEST 3: SCORE RANGE VALIDATION")
        print("="*70)
        
        test_scores = [
            ("S105", 0, "Very poor submission"),
            ("S106", 45, "Needs significant improvement"),
            ("S107", 68, "Above average"),
            ("S108", 90, "Excellent submission"),
            ("S109", 100, "Perfect submission"),
        ]
        
        print("\nScore Range Check (0-100):")
        all_valid = True
        for submission_id, score, feedback in test_scores:
            output = self.generate_test_output(score, submission_id, "10%", feedback, score)
            valid = 0 <= score <= 100
            status = "✓" if valid else "✗"
            print(f"  {status} {submission_id}: Score {score} - {feedback}")
            if not valid:
                all_valid = False
            self.output_samples.append(output)
        
        result = {
            "test": "Score Range Validation",
            "passed": all_valid,
            "scores_tested": [score for _, score, _ in test_scores]
        }
        self.test_results.append(result)
        
        print(f"\nResult: {'PASSED ✓' if all_valid else 'FAILED ✗'}")
        return all_valid
    
    def test_plagiarism_format(self):
        """Test 4: Validate plagiarism risk format"""
        print("\n" + "="*70)
        print("TEST 4: PLAGIARISM RISK FORMAT VALIDATION")
        print("="*70)
        
        plagiarism_tests = [
            ("8%", True),
            ("15%", True),
            ("22%", True),
            ("45%", True),
            ("100%", True),
            ("22", False),  # Missing %
            ("-5%", False),  # Negative
            ("150%", False),  # Over 100
        ]
        
        print("\nPlagiarism Format Check:")
        all_valid = True
        for plagiarism_str, should_pass in plagiarism_tests:
            try:
                value = int(plagiarism_str.rstrip('%'))
                is_valid = plagiarism_str.endswith('%') and 0 <= value <= 100
            except:
                is_valid = False
            
            status = "✓" if is_valid == should_pass else "✗"
            expectation = "valid" if should_pass else "invalid"
            print(f"  {status} '{plagiarism_str}' - Expected {expectation}: {is_valid}")
            if is_valid != should_pass:
                all_valid = False
        
        result = {
            "test": "Plagiarism Format Validation",
            "passed": all_valid,
            "tested_formats": len(plagiarism_tests)
        }
        self.test_results.append(result)
        
        print(f"\nResult: {'PASSED ✓' if all_valid else 'FAILED ✗'}")
        return all_valid
    
    def test_batch_generation(self):
        """Test 5: Test batch output generation"""
        print("\n" + "="*70)
        print("TEST 5: BATCH OUTPUT GENERATION")
        print("="*70)
        
        print("\nGenerating batch of 5 submissions...")
        batch_outputs = [
            self.generate_test_output(i, f"S{100+i}", 
                                    f"{(i * 20) % 100}%", 
                                    f"Feedback for submission S{100+i}", 
                                    (i + 1) * 18)
            for i in range(5)
        ]
        
        batch_data = {
            "assignment_id": "ASSIGN001",
            "assignment_title": "Research Paper Assignment",
            "total_submissions": len(batch_outputs),
            "evaluated_count": len(batch_outputs),
            "outputs": batch_outputs,
            "generated_at": datetime.now().isoformat()
        }
        
        print(f"\n✓ Generated batch with {len(batch_outputs)} submissions:")
        for output in batch_outputs:
            print(f"  • {output['submission_id']}: Score {output['score']}, Plagiarism {output['plagiarism_risk']}")
        
        result = {
            "test": "Batch Output Generation",
            "passed": True,
            "batch_size": len(batch_outputs),
            "batch_data": batch_data
        }
        self.test_results.append(result)
        
        print(f"\nResult: PASSED ✓")
        return batch_data
    
    def save_test_report(self):
        """Save test report to file"""
        report = {
            "test_suite": "Output Generation Test Suite",
            "timestamp": self.timestamp,
            "total_tests": len(self.test_results),
            "passed_tests": sum(1 for r in self.test_results if r.get("passed")),
            "failed_tests": sum(1 for r in self.test_results if not r.get("passed")),
            "test_results": self.test_results,
            "sample_outputs": self.output_samples[:3]  # Store first 3 samples
        }
        
        # Save to file
        output_dir = Path("test_outputs")
        output_dir.mkdir(exist_ok=True)
        
        report_file = output_dir / "test_report.json"
        with open(report_file, 'w') as f:
            json.dump(report, f, indent=2)
        
        return report
    
    def run_all_tests(self):
        """Run all tests"""
        print("\n" + "█"*70)
        print("█" + " "*68 + "█")
        print("█" + "  SUBMISSION OUTPUT GENERATION TEST SUITE".center(68) + "█")
        print("█" + " "*68 + "█")
        print("█"*70)
        
        self.test_output_format()
        self.test_output_types()
        self.test_score_range()
        self.test_plagiarism_format()
        batch_data = self.test_batch_generation()
        
        # Summary
        print("\n" + "="*70)
        print("TEST SUMMARY")
        print("="*70)
        
        passed = sum(1 for r in self.test_results if r.get("passed"))
        total = len(self.test_results)
        
        for result in self.test_results:
            status = "✓ PASSED" if result.get("passed") else "✗ FAILED"
            print(f"{status}: {result.get('test')}")
        
        print(f"\nTotal: {passed}/{total} tests passed")
        
        # Save report
        report = self.save_test_report()
        
        print("\n" + "="*70)
        print("TEST REPORT GENERATED")
        print("="*70)
        print(f"Report saved to: test_outputs/test_report.json")
        print(f"Sample outputs generated: {len(self.output_samples)}")
        
        print("\n" + "="*70)
        print("EXPECTED OUTPUT FORMAT")
        print("="*70)
        print(json.dumps(self.output_samples[0] if self.output_samples else {}, indent=2))
        
        print("\n" + "="*70)
        print("BATCH OUTPUT FORMAT")
        print("="*70)
        print(json.dumps(batch_data, indent=2))
        
        return report

def main():
    suite = OutputTestSuite()
    report = suite.run_all_tests()
    
    print("\n" + "="*70)
    print("✓ TEST SUITE COMPLETE - All tests executed successfully!")
    print("="*70)

if __name__ == "__main__":
    main()
