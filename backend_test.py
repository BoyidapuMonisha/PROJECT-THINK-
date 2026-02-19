#!/usr/bin/env python3

import requests
import json
import sys
import time
from datetime import datetime
from typing import Dict, Any

class AssignAITester:
    def __init__(self, base_url: str = "https://assignai.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.student_token = None
        self.instructor_token = None
        self.student_user = None
        self.instructor_user = None
        self.created_assignment_id = None
        self.created_submission_id = None
        self.tests_run = 0
        self.tests_passed = 0

    def log(self, message: str):
        """Log test messages with timestamp"""
        timestamp = datetime.now().strftime("%H:%M:%S")
        print(f"[{timestamp}] {message}")

    def run_test(self, name: str, method: str, endpoint: str, expected_status: int, 
                 data: Any = None, files: Dict = None, token: str = None, 
                 form_data: bool = False) -> tuple:
        """Run a single API test"""
        url = f"{self.api_url}{endpoint}"
        headers = {}
        
        if token:
            headers['Authorization'] = f'Bearer {token}'

        # Handle different content types
        if form_data or files:
            # For form data or file uploads, don't set Content-Type
            pass
        else:
            headers['Content-Type'] = 'application/json'

        self.tests_run += 1
        self.log(f"🔍 Testing {name}...")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=30)
            elif method == 'POST':
                if form_data:
                    response = requests.post(url, data=data, headers=headers, timeout=30)
                elif files:
                    response = requests.post(url, data=data, files=files, headers=headers, timeout=30)
                else:
                    response = requests.post(url, json=data, headers=headers, timeout=30)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers, timeout=30)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers, timeout=30)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                self.log(f"✅ {name} - Status: {response.status_code}")
                try:
                    response_json = response.json() if response.content else {}
                except:
                    response_json = {}
                return True, response_json
            else:
                self.log(f"❌ {name} - Expected {expected_status}, got {response.status_code}")
                try:
                    error_detail = response.json().get('detail', 'No detail')
                    self.log(f"   Error: {error_detail}")
                except:
                    self.log(f"   Response: {response.text}")
                return False, {}

        except requests.exceptions.ConnectionError:
            self.log(f"❌ {name} - Connection failed! Backend not accessible at {self.base_url}")
            return False, {}
        except requests.exceptions.Timeout:
            self.log(f"❌ {name} - Request timed out")
            return False, {}
        except Exception as e:
            self.log(f"❌ {name} - Error: {str(e)}")
            return False, {}

    def test_auth_registration(self):
        """Test user registration for both roles"""
        self.log("\n=== AUTHENTICATION TESTS ===")
        
        # Test student registration
        student_data = {
            "email": f"student_{int(time.time())}@test.com",
            "password": "TestPass123!",
            "name": "Test Student",
            "role": "student"
        }
        success, response = self.run_test(
            "Student Registration", "POST", "/auth/register", 200, student_data
        )
        if success and 'token' in response:
            self.student_token = response['token']
            self.student_user = response['user']
            self.log(f"   Student ID: {self.student_user['id']}")
        else:
            self.log("❌ Failed to register student - critical error")
            return False

        # Test instructor registration
        instructor_data = {
            "email": f"instructor_{int(time.time())}@test.com",
            "password": "TestPass123!",
            "name": "Test Instructor", 
            "role": "instructor"
        }
        success, response = self.run_test(
            "Instructor Registration", "POST", "/auth/register", 200, instructor_data
        )
        if success and 'token' in response:
            self.instructor_token = response['token']
            self.instructor_user = response['user']
            self.log(f"   Instructor ID: {self.instructor_user['id']}")
        else:
            self.log("❌ Failed to register instructor - critical error")
            return False

        return True

    def test_auth_login(self):
        """Test login functionality"""
        # Test student login
        login_data = {
            "email": self.student_user['email'] if self.student_user else "nonexistent@test.com",
            "password": "TestPass123!"
        }
        success, _ = self.run_test(
            "Student Login", "POST", "/auth/login", 200, login_data
        )
        
        # Test instructor login  
        login_data = {
            "email": self.instructor_user['email'] if self.instructor_user else "nonexistent@test.com", 
            "password": "TestPass123!"
        }
        success, _ = self.run_test(
            "Instructor Login", "POST", "/auth/login", 200, login_data
        )

        # Test invalid login
        success, _ = self.run_test(
            "Invalid Login", "POST", "/auth/login", 401, 
            {"email": "wrong@test.com", "password": "wrong"}
        )

    def test_auth_me(self):
        """Test getting current user"""
        success, _ = self.run_test(
            "Get Student Profile", "GET", "/auth/me", 200, token=self.student_token
        )
        success, _ = self.run_test(
            "Get Instructor Profile", "GET", "/auth/me", 200, token=self.instructor_token
        )

    def test_assignments(self):
        """Test assignment creation and retrieval"""
        self.log("\n=== ASSIGNMENT TESTS ===")
        
        # Test creating assignment as instructor
        assignment_data = {
            "title": "Test Assignment - Math Problems",
            "description": "Solve the following calculus problems showing all work. Pay attention to proper notation and step-by-step solutions.",
            "due_date": "2024-12-31"
        }
        success, response = self.run_test(
            "Create Assignment (Instructor)", "POST", "/assignments", 200, 
            assignment_data, token=self.instructor_token
        )
        if success:
            self.created_assignment_id = response.get('id')
            self.log(f"   Assignment ID: {self.created_assignment_id}")

        # Test student cannot create assignment
        success, _ = self.run_test(
            "Create Assignment (Student - Should Fail)", "POST", "/assignments", 403, 
            assignment_data, token=self.student_token
        )

        # Test getting all assignments
        success, response = self.run_test(
            "Get All Assignments", "GET", "/assignments", 200, token=self.student_token
        )
        if success:
            self.log(f"   Found {len(response)} assignments")

        # Test getting specific assignment
        if self.created_assignment_id:
            success, _ = self.run_test(
                "Get Assignment by ID", "GET", f"/assignments/{self.created_assignment_id}", 
                200, token=self.student_token
            )

    def test_submissions(self):
        """Test submission creation and retrieval"""
        self.log("\n=== SUBMISSION TESTS ===")
        
        if not self.created_assignment_id:
            self.log("❌ No assignment ID available for submission tests")
            return

        # Test submission as student
        submission_content = """
        Solution to Assignment:
        
        Problem 1: Calculate the derivative of f(x) = x^3 + 2x^2 - 5x + 1
        
        Using the power rule:
        f'(x) = 3x^2 + 4x - 5
        
        Problem 2: Find the integral of g(x) = 2x + 3
        
        ∫(2x + 3)dx = x^2 + 3x + C
        
        This completes the assignment requirements.
        """
        
        # Create submission using form data (matching the API)
        success, response = self.run_test(
            "Create Text Submission", "POST", "/submissions", 200,
            data={'assignment_id': self.created_assignment_id, 'content': submission_content.strip()}, 
            token=self.student_token, form_data=True
        )
        if success:
            self.created_submission_id = response.get('id')
            self.log(f"   Submission ID: {self.created_submission_id}")

        # Test instructor cannot submit
        success, _ = self.run_test(
            "Create Submission (Instructor - Should Fail)", "POST", "/submissions", 403,
            data={'assignment_id': self.created_assignment_id, 'content': submission_content.strip()}, 
            token=self.instructor_token, form_data=True
        )

        # Test getting submissions as student (only sees own)
        success, response = self.run_test(
            "Get Student Submissions", "GET", "/submissions", 200, token=self.student_token
        )
        if success:
            self.log(f"   Student sees {len(response)} submissions")

        # Test getting submissions as instructor (sees all for their assignments)
        success, response = self.run_test(
            "Get All Submissions (Instructor)", "GET", "/submissions", 200, token=self.instructor_token
        )
        if success:
            self.log(f"   Instructor sees {len(response)} submissions")

    def test_evaluation(self):
        """Test AI evaluation functionality"""
        self.log("\n=== EVALUATION TESTS ===")
        
        if not self.created_submission_id:
            self.log("❌ No submission ID available for evaluation tests")
            return

        # Test student cannot evaluate
        success, _ = self.run_test(
            "Evaluate Submission (Student - Should Fail)", "POST", 
            f"/submissions/{self.created_submission_id}/evaluate", 403, token=self.student_token
        )

        # Test instructor can evaluate
        self.log("⏳ Running AI evaluation (this may take 10-15 seconds)...")
        success, response = self.run_test(
            "Evaluate Submission (Instructor)", "POST", 
            f"/submissions/{self.created_submission_id}/evaluate", 200, token=self.instructor_token
        )
        
        if success:
            self.log(f"   Plagiarism Risk: {response.get('plagiarism_risk', 'N/A')}")
            self.log(f"   Score: {response.get('score', 'N/A')}")
            feedback = response.get('feedback_summary', '')
            if len(feedback) > 100:
                self.log(f"   Feedback: {feedback[:100]}...")
            else:
                self.log(f"   Feedback: {feedback}")

    def test_stats(self):
        """Test statistics endpoints"""
        self.log("\n=== STATISTICS TESTS ===")
        
        # Test student stats
        success, response = self.run_test(
            "Get Student Stats", "GET", "/stats/student", 200, token=self.student_token
        )
        if success:
            self.log(f"   Student stats: {response}")

        # Test instructor stats
        success, response = self.run_test(
            "Get Instructor Stats", "GET", "/stats/instructor", 200, token=self.instructor_token
        )
        if success:
            self.log(f"   Instructor stats: {response}")

        # Test cross-role access denial
        success, _ = self.run_test(
            "Student Access Instructor Stats (Should Fail)", "GET", "/stats/instructor", 403, 
            token=self.student_token
        )

    def test_error_cases(self):
        """Test various error scenarios"""
        self.log("\n=== ERROR HANDLING TESTS ===")
        
        # Test unauthorized access (expect 403 not 401 for this endpoint)
        success, _ = self.run_test(
            "Unauthorized Access", "GET", "/assignments", 403
        )

        # Test invalid token
        success, _ = self.run_test(
            "Invalid Token", "GET", "/assignments", 401, token="invalid-token"
        )

        # Test non-existent resources
        success, _ = self.run_test(
            "Non-existent Assignment", "GET", "/assignments/non-existent-id", 404, 
            token=self.student_token
        )

    def run_full_test_suite(self):
        """Run comprehensive test suite"""
        start_time = time.time()
        
        self.log("🚀 Starting Assignment Evaluation Platform API Tests")
        self.log(f"   Backend URL: {self.base_url}")
        
        # Test authentication first (critical)
        if not self.test_auth_registration():
            self.log("❌ CRITICAL: Authentication setup failed - stopping tests")
            return False

        # Run remaining tests
        self.test_auth_login()
        self.test_auth_me()
        self.test_assignments()
        self.test_submissions()
        self.test_evaluation()
        self.test_stats()
        self.test_error_cases()

        # Print results
        duration = time.time() - start_time
        self.log(f"\n📊 Test Results:")
        self.log(f"   Tests passed: {self.tests_passed}/{self.tests_run}")
        self.log(f"   Success rate: {(self.tests_passed/self.tests_run*100):.1f}%")
        self.log(f"   Duration: {duration:.1f}s")

        if self.tests_passed == self.tests_run:
            self.log("🎉 All tests passed!")
            return True
        else:
            failed = self.tests_run - self.tests_passed
            self.log(f"❌ {failed} tests failed")
            return False

def main():
    tester = AssignAITester()
    success = tester.run_full_test_suite()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())