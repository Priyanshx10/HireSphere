CREATE TYPE "UserRole" AS ENUM ('CANDIDATE','EMPLOYER','ADMIN');
CREATE TYPE "CompanyStatus" AS ENUM ('PENDING','VERIFIED','REJECTED','SUSPENDED');
CREATE TYPE "MemberRole" AS ENUM ('OWNER','RECRUITER','HIRING_MANAGER');
CREATE TYPE "JobStatus" AS ENUM ('DRAFT','PUBLISHED','PAUSED','CLOSED');
CREATE TYPE "EmploymentType" AS ENUM ('FULL_TIME','PART_TIME','CONTRACT','INTERNSHIP');
CREATE TYPE "ApplicationStatus" AS ENUM ('SUBMITTED','IN_REVIEW','SHORTLISTED','INTERVIEW','OFFER','REJECTED','WITHDRAWN');
CREATE TYPE "MessageStatus" AS ENUM ('SENT','DELIVERED','READ');
CREATE TYPE "NotificationType" AS ENUM ('APPLICATION_UPDATE','NEW_MESSAGE','INTERVIEW','COMPANY_VERIFICATION','SYSTEM');

CREATE TABLE "User" (
 "id" TEXT NOT NULL, "name" TEXT NOT NULL, "email" TEXT NOT NULL, "passwordHash" TEXT NOT NULL,
 "role" "UserRole" NOT NULL DEFAULT 'CANDIDATE', "headline" TEXT, "location" TEXT,
 "skills" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[], "emailVerifiedAt" TIMESTAMP(3), "resumeUrl" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Company" (
 "id" TEXT NOT NULL, "name" TEXT NOT NULL, "slug" TEXT NOT NULL, "website" TEXT, "domain" TEXT,
 "description" TEXT, "logoUrl" TEXT, "status" "CompanyStatus" NOT NULL DEFAULT 'PENDING',
 "verificationNote" TEXT, "ownerId" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Company_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "CompanyMember" (
 "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "companyId" TEXT NOT NULL, "role" "MemberRole" NOT NULL DEFAULT 'RECRUITER',
 "active" BOOLEAN NOT NULL DEFAULT true, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "CompanyMember_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Job" (
 "id" TEXT NOT NULL, "companyId" TEXT NOT NULL, "title" TEXT NOT NULL, "description" TEXT NOT NULL,
 "location" TEXT, "employmentType" "EmploymentType" NOT NULL DEFAULT 'FULL_TIME', "workplace" TEXT,
 "salaryMin" INTEGER, "salaryMax" INTEGER, "currency" TEXT NOT NULL DEFAULT 'INR',
 "skills" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[], "status" "JobStatus" NOT NULL DEFAULT 'DRAFT',
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "Job_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Application" (
 "id" TEXT NOT NULL, "candidateId" TEXT NOT NULL, "jobId" TEXT NOT NULL, "assignedToId" TEXT,
 "status" "ApplicationStatus" NOT NULL DEFAULT 'SUBMITTED', "coverLetter" TEXT, "resumeUrl" TEXT,
 "matchScore" INTEGER, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "Application_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "ApplicationEvent" (
 "id" TEXT NOT NULL, "applicationId" TEXT NOT NULL, "actorId" TEXT, "fromStatus" "ApplicationStatus",
 "toStatus" "ApplicationStatus" NOT NULL, "note" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "ApplicationEvent_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Conversation" (
 "id" TEXT NOT NULL, "applicationId" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Conversation_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Message" (
 "id" TEXT NOT NULL, "conversationId" TEXT NOT NULL, "senderId" TEXT NOT NULL, "body" TEXT NOT NULL,
 "status" "MessageStatus" NOT NULL DEFAULT 'SENT', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Notification" (
 "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "type" "NotificationType" NOT NULL, "title" TEXT NOT NULL,
 "body" TEXT NOT NULL, "readAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE INDEX "User_role_idx" ON "User"("role");
CREATE UNIQUE INDEX "Company_slug_key" ON "Company"("slug");
CREATE INDEX "Company_status_idx" ON "Company"("status");
CREATE UNIQUE INDEX "CompanyMember_userId_companyId_key" ON "CompanyMember"("userId","companyId");
CREATE INDEX "CompanyMember_companyId_active_idx" ON "CompanyMember"("companyId","active");
CREATE INDEX "Job_status_createdAt_idx" ON "Job"("status","createdAt");
CREATE INDEX "Job_companyId_status_idx" ON "Job"("companyId","status");
CREATE UNIQUE INDEX "Application_candidateId_jobId_key" ON "Application"("candidateId","jobId");
CREATE INDEX "Application_candidateId_createdAt_idx" ON "Application"("candidateId","createdAt");
CREATE INDEX "Application_jobId_status_idx" ON "Application"("jobId","status");
CREATE INDEX "Application_assignedToId_status_idx" ON "Application"("assignedToId","status");
CREATE INDEX "ApplicationEvent_applicationId_createdAt_idx" ON "ApplicationEvent"("applicationId","createdAt");
CREATE UNIQUE INDEX "Conversation_applicationId_key" ON "Conversation"("applicationId");
CREATE INDEX "Message_conversationId_createdAt_idx" ON "Message"("conversationId","createdAt");
CREATE INDEX "Notification_userId_readAt_createdAt_idx" ON "Notification"("userId","readAt","createdAt");

ALTER TABLE "Company" ADD CONSTRAINT "Company_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CompanyMember" ADD CONSTRAINT "CompanyMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CompanyMember" ADD CONSTRAINT "CompanyMember_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Job" ADD CONSTRAINT "Job_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Application" ADD CONSTRAINT "Application_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Application" ADD CONSTRAINT "Application_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Application" ADD CONSTRAINT "Application_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ApplicationEvent" ADD CONSTRAINT "ApplicationEvent_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Message" ADD CONSTRAINT "Message_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Message" ADD CONSTRAINT "Message_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
