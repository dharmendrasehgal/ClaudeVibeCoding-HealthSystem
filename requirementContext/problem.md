You are a health care professtional expert please decide your self with miniml prototyping, please consider following requirement:
#Requirement: Create a "Professional HealthCare System" web app:
##Role: Admin[1], HOD[10], Docter[50], Assistent[500], Patient[5000]
##Dashboard: Admin, HOD, Doctor, Assistent, patient
##Themes: Light, Dark, Blue, Green, Amber.

###Patient Dashboard:
1- The patient can add his personal general information for doctor's reference. 
2- The patient page should include fields for name, age, gender, medical history, current medications, and any allergies. 
3- The patient should see all the docter's notes with doctor name aginst the notes.
4- The patient Shouldn't allows to switch themes from their profile/settings
###Doctor Dashboard:
1- The doctors can add notes and recommendations based on the avilable patient's information.
2- Doctor can access the patient list and assign to them self for update notes for respective patient.
3- Doctor can refer to different docter if needed.
###HOD Dashboard
1- Should have provision to see all the Docters and Patient lists.
2- Should have provision to update/reassign the docters for respective patient.
###Admin Dashboard
1- Should created automatically on first system startup with credentials (admin@clinic.com / password@123)
2- Should have provision to see all the List & Profiles for HOD's, Docters, Assistent and Patient.
3- Should have permissiion to update/reassign the docters for respective patient.
4- He can control the complete application flow, e.g. if require he can delete all the HODs, Patients, Assistent and docters to ship this application into new clinic.
5- He should have provision for theme selection from available [Themes] in the systems and can be custumize for clinic specific.
6- He should see all system analytics/stats, System health metrics, Activity logs  or just management functions.
###Assistent Dashboard:
1- He can view and reply the notes for doctor advised.
2- He can asks more questions to doctor/patient for clerifications, and doctor/hod can see all questions and answer but patient can see only the doctor notes.
###General
1- The web app should be user-friendly and easy to navigate.
2- The app should be secure and compliant with healthcare regulations to protect patient information.
3- Application should compile & build successfully and steps auto[docker, docker-compose] and manual should be captured in quickstart
4- All roles should registere/signup and login successfully.
5- All roles should have provision to forget password, user can reset using of email verification or OTP.
6- All forms should have default values and have suggestion while any user typing in the filed, decide important fields yourself for suggestions.
7- LLM suggestions can be taken from of the LLM modles (llama should installed and configure on port [11434] in the system for use)
8- Help generate a HealthCareAgent MD file with consolidated requirement soutions in 'outputs/agentSoultion', this will help in future in deployment and generate for new clinic/Hospital.
9- Generated Applcation should sanitized after creation/expenstions/modifications. Help generate the sanity checklist.
10- Theme preference be saved to user profile and local storage
11- Applcation & Dashboard Theme should be professtional and user catcy[Domain: Health Care]

1-Technology Stack: You are a senior techincal profestionals, Decide your self.
2- Authentication & Email
For password reset/OTP, use [Gmail SMTP] email service
Should OTP be email-based
3. LLM Integration Used for: 
Form field suggestions while typing? yes
Doctor's note recommendations? yes
Patient history analysis? Yes
This Should be real-time
4. "Minimal Prototyping" Scope
Full implementation of all requirements with core features.
Please include sample test data.
5. Data & Features
For Doctor referrals: Should referred doctors be able to see the patient data? Yes, if doctor permitted
Should there be an approval workflow for doctor assignments by HOD? yes
For analytics/stats, which metrics are most important? Patient count, appointment history
6. Deployment
Should I generate both Docker and docker-compose for full stack? yes
Single container or multi-container setup?multi-container