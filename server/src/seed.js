import { pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { User } from './models/User.js';
import { Village } from './models/Village.js';
import { SurveyParcel } from './models/SurveyParcel.js';
import { Application } from './models/Application.js';
import { Consent } from './models/Consent.js';
import { NOC } from './models/Noc.js';
import { Document } from './models/Document.js';
import { Query } from './models/Query.js';
import { Inspection } from './models/Inspection.js';
import { CommitteeMeeting } from './models/CommitteeMeeting.js';
import { Order } from './models/Order.js';
import { FellingLog } from './models/FellingLog.js';
import { TransitPermit } from './models/TransitPermit.js';
import { ReplantingCheck } from './models/ReplantingCheck.js';
import { SlaTimer } from './models/SlaTimer.js';
import { Device } from './models/Device.js';
import { SensorEvent } from './models/SensorEvent.js';
import { Alert } from './models/Alert.js';
import { AuditLog } from './models/AuditLog.js';
import { NotificationLog } from './models/NotificationLog.js';
import { Settings, getActiveSettings } from './models/Settings.js';
import { encryptSecretKey, hashSecretKey } from './services/cryptoService.js';
import { storageService } from './services/storageService.js';
import { computeTreeListHash } from './services/permitService.js';
import { createOfficialPdfDocument, buildPermitOrderLines } from './services/pdfService.js';
import { startSlaTimer } from './services/slaService.js';
import { recordAudit } from './services/auditService.js';

const SAMPLE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAADklEQVQI12Ng+M+AgQAABQAB/gV+LAAAAABJRU5ErkJggg==';

export async function seedDatabase({ reset = false } = {}) {
  if (reset) {
    await Promise.all([
      User.deleteMany({}),
      Village.deleteMany({}),
      SurveyParcel.deleteMany({}),
      Application.deleteMany({}),
      Consent.deleteMany({}),
      NOC.deleteMany({}),
      Document.deleteMany({}),
      Query.deleteMany({}),
      Inspection.deleteMany({}),
      CommitteeMeeting.deleteMany({}),
      Order.deleteMany({}),
      FellingLog.deleteMany({}),
      TransitPermit.deleteMany({}),
      ReplantingCheck.deleteMany({}),
      SlaTimer.deleteMany({}),
      Device.deleteMany({}),
      SensorEvent.deleteMany({}),
      Alert.deleteMany({}),
      AuditLog.deleteMany({}),
      NotificationLog.deleteMany({}),
      Settings.deleteMany({}),
    ]);
  }

  const existingUsers = await User.countDocuments();
  if (existingUsers > 0 && !reset) {
    return { seeded: false };
  }

  await getActiveSettings();
  const passwordHash = await bcrypt.hash('arbor-demo-pass', 10);

  // 1. Seed 13 KKH-42 roles + 2nd Joint Co-Owner Landowner (Dummy Data Only)
  const users = await User.insertMany([
    {
      name: 'Sample Applicant Contractor',
      email: 'applicant@arbor-kk.example',
      passwordHash,
      role: 'APPLICANT',
      departmentTitle: 'Registered Timber Buyer / Applicant',
      maskedId: 'XXXX-XXXX-4101',
      phone: '+91 90000 00101',
      jurisdiction: { division: 'Padmanabhapuram Sub-Division', taluks: ['Kalkulam', 'Vilavancode', 'Thovalai'], villages: [], ranges: [] },
    },
    {
      name: 'Sample Landowner Selvam',
      email: 'landowner@arbor-kk.example',
      passwordHash,
      role: 'LANDOWNER',
      departmentTitle: 'Patta Holder (Primary)',
      maskedId: 'XXXX-XXXX-5201',
      phone: '+91 90000 00102',
      jurisdiction: { division: 'Padmanabhapuram Sub-Division', villages: ['Thuckalay', 'Pechiparai', 'Tirparappu'] },
      consentDefault: true,
    },
    {
      name: 'Sample Co-Owner Meenakshi',
      email: 'coowner@arbor-kk.example',
      passwordHash,
      role: 'LANDOWNER',
      departmentTitle: 'Joint Patta Co-Owner',
      maskedId: 'XXXX-XXXX-5202',
      phone: '+91 90000 00103',
      jurisdiction: { division: 'Padmanabhapuram Sub-Division', villages: ['Pechiparai'] },
      consentDefault: true,
    },
    {
      name: 'Sample VAO Thuckalay-Zone',
      email: 'vao@arbor-kk.example',
      passwordHash,
      role: 'VAO',
      departmentTitle: 'Village Administrative Officer',
      maskedId: 'XXXX-XXXX-6101',
      phone: '+91 90000 00104',
      jurisdiction: {
        division: 'Padmanabhapuram Sub-Division',
        taluks: ['Kalkulam', 'Thovalai', 'Vilavancode'],
        villages: ['Thuckalay', 'Pechiparai', 'Kulasekaram', 'Boothapandi', 'Aralvaimozhi', 'Tirparappu', 'Mylaudy', 'Kuzhithurai'],
      },
    },
    {
      name: 'Sample Tahsildar Kalkulam',
      email: 'tahsildar@arbor-kk.example',
      passwordHash,
      role: 'TAHSILDAR',
      departmentTitle: 'Taluk Office Tahsildar',
      maskedId: 'XXXX-XXXX-6201',
      phone: '+91 90000 00105',
      jurisdiction: {
        division: 'Padmanabhapuram Sub-Division',
        taluks: ['Kalkulam', 'Thovalai', 'Vilavancode'],
      },
    },
    {
      name: 'Sample DFO Office Clerk',
      email: 'clerk@arbor-kk.example',
      passwordHash,
      role: 'DFO_OFFICE_CLERK',
      departmentTitle: 'Scrutiny Desk, District Forest Office',
      maskedId: 'XXXX-XXXX-7101',
      phone: '+91 90000 00106',
      jurisdiction: { division: 'Kanniyakumari Forest Division' },
    },
    {
      name: 'Sample District Forest Officer',
      email: 'dfo@arbor-kk.example',
      passwordHash,
      role: 'DFO',
      departmentTitle: 'DFO Kanniyakumari Division',
      maskedId: 'XXXX-XXXX-7201',
      phone: '+91 90000 00107',
      jurisdiction: { division: 'Kanniyakumari Forest Division', ranges: ['Kulasekaram Range', 'Boothapandi Range'] },
    },
    {
      name: 'Sample Forest Range Officer',
      email: 'fro@arbor-kk.example',
      passwordHash,
      role: 'FRO',
      departmentTitle: 'Range Officer (Kulasekaram & Boothapandi)',
      maskedId: 'XXXX-XXXX-7301',
      phone: '+91 90000 00108',
      jurisdiction: { division: 'Kanniyakumari Forest Division', ranges: ['Kulasekaram Range', 'Boothapandi Range'] },
    },
    {
      name: 'Sample Forester Enumerator',
      email: 'forester@arbor-kk.example',
      passwordHash,
      role: 'FORESTER',
      departmentTitle: 'Section Forester / Enumeration Officer',
      maskedId: 'XXXX-XXXX-7401',
      phone: '+91 90000 00109',
      jurisdiction: { division: 'Kanniyakumari Forest Division', ranges: ['Kulasekaram Range', 'Boothapandi Range'] },
    },
    {
      name: 'Sample Committee Secretary (PA)',
      email: 'secretary@arbor-kk.example',
      passwordHash,
      role: 'COMMITTEE_SECRETARY',
      departmentTitle: 'PA (General) to Collector',
      maskedId: 'XXXX-XXXX-8101',
      phone: '+91 90000 00110',
      jurisdiction: { division: 'Kanniyakumari District' },
    },
    {
      name: 'Sample Committee Member (EE Agri)',
      email: 'committee@arbor-kk.example',
      passwordHash,
      role: 'COMMITTEE_MEMBER',
      departmentTitle: 'Executive Engineer (Agriculture / Soil Conservation)',
      maskedId: 'XXXX-XXXX-8201',
      phone: '+91 90000 00111',
      jurisdiction: { division: 'Kanniyakumari District' },
    },
    {
      name: 'Sample District Collector',
      email: 'collector@arbor-kk.example',
      passwordHash,
      role: 'DISTRICT_COLLECTOR',
      departmentTitle: 'District Collector & Hill Area Committee Chair',
      maskedId: 'XXXX-XXXX-8301',
      phone: '+91 90000 00112',
      jurisdiction: { division: 'Kanniyakumari District' },
    },
    {
      name: 'Sample Sub-Collector Oversight',
      email: 'subcollector@arbor-kk.example',
      passwordHash,
      role: 'SUB_COLLECTOR',
      departmentTitle: "Sub-Collector's Office, Padmanabhapuram",
      maskedId: 'XXXX-XXXX-8401',
      phone: '+91 90000 00113',
      jurisdiction: { division: 'Padmanabhapuram Sub-Division', taluks: ['Kalkulam', 'Vilavancode'] },
    },
    {
      name: 'Sample Platform Admin',
      email: 'admin@arbor-kk.example',
      passwordHash,
      role: 'ADMIN',
      departmentTitle: 'System Master Data Administrator',
      maskedId: 'XXXX-XXXX-9999',
      phone: '+91 90000 00199',
      jurisdiction: { division: 'District Control Room' },
    },
  ]);

  const byEmail = Object.fromEntries(users.map((u) => [u.email, u]));
  const applicant = byEmail['applicant@arbor-kk.example'];
  const owner1 = byEmail['landowner@arbor-kk.example'];
  const owner2 = byEmail['coowner@arbor-kk.example'];
  const vao = byEmail['vao@arbor-kk.example'];
  const tahsildar = byEmail['tahsildar@arbor-kk.example'];
  const clerk = byEmail['clerk@arbor-kk.example'];
  const dfo = byEmail['dfo@arbor-kk.example'];
  const fro = byEmail['fro@arbor-kk.example'];
  const secretary = byEmail['secretary@arbor-kk.example'];
  const subCollector = byEmail['subcollector@arbor-kk.example'];

  // 2. Seed 3 Taluks, 8 Villages (Hill Area & Non-Hill Area), 2 Ranges
  await Village.insertMany([
    { name: 'Thuckalay', taluk: 'Kalkulam', range: 'Kulasekaram Range', hillArea: false, ecoSensitive: false, centerGps: { lat: 8.241, lng: 77.315 } },
    { name: 'Pechiparai', taluk: 'Kalkulam', range: 'Kulasekaram Range', hillArea: true, ecoSensitive: true, centerGps: { lat: 8.445, lng: 77.311 } },
    { name: 'Kulasekaram', taluk: 'Kalkulam', range: 'Kulasekaram Range', hillArea: true, ecoSensitive: false, centerGps: { lat: 8.362, lng: 77.302 } },
    { name: 'Boothapandi', taluk: 'Thovalai', range: 'Boothapandi Range', hillArea: true, ecoSensitive: false, centerGps: { lat: 8.267, lng: 77.441 } },
    { name: 'Aralvaimozhi', taluk: 'Thovalai', range: 'Boothapandi Range', hillArea: false, ecoSensitive: false, centerGps: { lat: 8.255, lng: 77.541 } },
    { name: 'Tirparappu', taluk: 'Kalkulam', range: 'Kulasekaram Range', hillArea: false, ecoSensitive: false, centerGps: { lat: 8.391, lng: 77.262 } },
    { name: 'Mylaudy', taluk: 'Thovalai', range: 'Boothapandi Range', hillArea: false, ecoSensitive: false, centerGps: { lat: 8.151, lng: 77.482 } },
    { name: 'Kuzhithurai', taluk: 'Vilavancode', range: 'Kulasekaram Range', hillArea: false, ecoSensitive: false, centerGps: { lat: 8.316, lng: 77.211 } },
  ]);

  const approvedPolygon = {
    type: 'Polygon',
    coordinates: [
      [
        [77.311, 8.237],
        [77.319, 8.237],
        [77.319, 8.245],
        [77.311, 8.245],
        [77.311, 8.237],
      ],
    ],
  };

  // 3. Seed Dummy Survey Parcels (including joint ownership parcel 204/1B)
  const parcels = await SurveyParcel.insertMany([
    {
      surveyNumber: '318/2A',
      village: 'Thuckalay',
      taluk: 'Kalkulam',
      range: 'Kulasekaram Range',
      landCategory: 'PATTA',
      areaHectares: 0.65,
      pattaNumber: 'PATTA-THK-318',
      owners: [
        { userId: owner1._id, name: owner1.name, maskedId: owner1.maskedId, ownerType: 'PRIMARY' },
      ],
      geometry: approvedPolygon,
    },
    {
      surveyNumber: '204/1B',
      village: 'Pechiparai',
      taluk: 'Kalkulam',
      range: 'Kulasekaram Range',
      landCategory: 'HILL_PRIVATE_FOREST',
      areaHectares: 1.4,
      pattaNumber: 'PATTA-PEC-204',
      owners: [
        { userId: owner1._id, name: owner1.name, maskedId: owner1.maskedId, ownerType: 'PRIMARY' },
        { userId: owner2._id, name: owner2.name, maskedId: owner2.maskedId, ownerType: 'CO_OWNER' },
      ],
      geometry: { type: 'Point', coordinates: [77.311, 8.445] },
    },
    {
      surveyNumber: '512/3C',
      village: 'Tirparappu',
      taluk: 'Kalkulam',
      range: 'Kulasekaram Range',
      landCategory: 'PATTA',
      areaHectares: 0.5,
      pattaNumber: 'PATTA-TIR-512',
      owners: [
        { userId: owner1._id, name: owner1.name, maskedId: owner1.maskedId, ownerType: 'PRIMARY' },
      ],
      geometry: { type: 'Point', coordinates: [77.262, 8.391] },
    },
    {
      surveyNumber: '78/4D',
      village: 'Boothapandi',
      taluk: 'Thovalai',
      range: 'Boothapandi Range',
      landCategory: 'PATTA',
      areaHectares: 0.8,
      pattaNumber: 'PATTA-BOO-078',
      owners: [
        { userId: owner1._id, name: owner1.name, maskedId: owner1.maskedId, ownerType: 'PRIMARY' },
        { userId: owner2._id, name: owner2.name, maskedId: owner2.maskedId, ownerType: 'CO_OWNER' },
      ],
      geometry: { type: 'Point', coordinates: [77.441, 8.267] },
    },
    {
      surveyNumber: '119/5A',
      village: 'Kuzhithurai',
      taluk: 'Vilavancode',
      range: 'Kulasekaram Range',
      landCategory: 'PATTA',
      areaHectares: 0.35,
      pattaNumber: 'PATTA-KUZ-119',
      owners: [
        { userId: owner1._id, name: owner1.name, maskedId: owner1.maskedId, ownerType: 'PRIMARY' },
      ],
      geometry: { type: 'Point', coordinates: [77.2114, 8.3168] },
    },
  ]);

  const now = new Date();
  const validFrom = new Date(now.getTime() - 2 * 86400 * 1000);
  const validTo = new Date(now.getTime() + 18 * 86400 * 1000);

  // 4A. SAMPLE FILE 1 (ROUTE_A): Approved Active Order covering Sensor D002
  const treesA = [
    { treeNo: 'T-01', species: 'Teak', count: 1, approxGirthCm: 112, lat: 8.241, lng: 77.315 },
    { treeNo: 'T-02', species: 'Teak', count: 1, approxGirthCm: 98, lat: 8.2412, lng: 77.3153 },
  ];
  const hashA = computeTreeListHash({ surveyNumber: '318/2A', village: 'Thuckalay', trees: treesA });
  const appA = await Application.create({
    acknowledgmentNumber: 'KKH42-2026-1001',
    orderNumber: 'ORD-2026-1001',
    routeType: 'ROUTE_A',
    effectiveRoute: 'ROUTE_A',
    applicantId: applicant._id,
    applicantType: 'BUYER_CONTRACTOR',
    applicantName: applicant.name,
    applicantMaskedId: applicant.maskedId,
    firmDetails: { firmName: 'Sample Green Timber Traders', propertyMark: 'KK-TM-42' },
    surveyParcelId: parcels[0]._id,
    surveyNumber: '318/2A',
    village: 'Thuckalay',
    taluk: 'Kalkulam',
    range: 'Kulasekaram Range',
    landCategory: 'PATTA',
    location: approvedPolygon,
    purpose: 'sale',
    trees: treesA,
    totalTrees: 2,
    treeListHash: hashA,
    state: 'APPROVED',
    revenueState: 'REVENUE_VERIFIED',
    revenueVerified: true,
    revenueRemarks: '[Tahsildar] Certified FMB & Patta verified for 318/2A.',
    assignedFroId: fro._id,
    assignedFroName: fro.name,
    validFrom,
    validTo,
    submittedAt: new Date(now.getTime() - 8 * 86400 * 1000),
    timeline: [
      { stage: 'SUBMITTED', fromState: 'AWAITING_CONSENT', toState: 'SUBMITTED', actorId: applicant._id, actorRole: 'APPLICANT', actorName: applicant.name, action: 'APPLICATION_SUBMITTED', reason: 'Acknowledgment KKH42-2026-1001 issued.' },
      { stage: 'REVENUE_VERIFIED', fromState: 'TAHSILDAR_PENDING', toState: 'REVENUE_VERIFIED', actorId: tahsildar._id, actorRole: 'TAHSILDAR', actorName: tahsildar.name, action: 'TAHSILDAR_APPROVE', reason: 'Title & FMB confirmed.' },
      { stage: 'INSPECTED', fromState: 'INSPECTION_SCHEDULED', toState: 'INSPECTED', actorId: fro._id, actorRole: 'FRO', actorName: fro.name, action: 'INSPECTION_COMPLETED', reason: '2 Teak stems verified on site.' },
      { stage: 'APPROVED', fromState: 'SANCTION_PENDING', toState: 'APPROVED', actorId: dfo._id, actorRole: 'DFO', actorName: dfo.name, action: 'PERMIT_ORDER_ISSUED', reason: 'Order ORD-2026-1001 issued by DFO.' },
    ],
  });

  await Consent.create({
    applicationId: appA._id,
    ownerId: owner1._id,
    ownerName: owner1.name,
    surveyNumber: '318/2A',
    exactTrees: treesA.map((t) => ({ species: t.species, count: t.count, approxGirthCm: t.approxGirthCm })),
    treeListHash: hashA,
    validityPeriodDays: 90,
    damageResponsibilityAccepted: true,
    paymentTerms: 'Sample agreed stumpage fee paid upon measurement.',
    decision: 'ACCEPTED',
    decidedAt: new Date(now.getTime() - 9 * 86400 * 1000),
  });

  await Inspection.create({
    applicationId: appA._id,
    assignedFroId: fro._id,
    assignedFroName: fro.name,
    scheduledDate: new Date(now.getTime() - 5 * 86400 * 1000),
    enumerationItems: [
      { treeNo: 'T-01', species: 'Teak', girthCm: 114, heightM: 12.5, lat: 8.241, lng: 77.315, recordedBy: fro._id, recordedByRole: 'FRO' },
      { treeNo: 'T-02', species: 'Teak', girthCm: 99, heightM: 11.0, lat: 8.2412, lng: 77.3153, recordedBy: fro._id, recordedByRole: 'FRO' },
    ],
    mahazar: { froSigned: true, froSignedAt: now, froName: fro.name, vaoSigned: true, vaoSignedAt: now, vaoName: vao.name, landownerSigned: true, landownerSignedAt: now, landownerName: owner1.name, landownerOtpMock: '421001' },
    reportFormName: 'Form II Field Inspection Report',
    recommendation: 'RECOMMEND',
    remarks: 'Both mature Teak trees match application and boundary pegs.',
    submittedAt: new Date(now.getTime() - 4 * 86400 * 1000),
  });

  const orderA = new Order({
    orderNumber: 'ORD-2026-1001',
    applicationId: appA._id,
    sanctioningAuthorityId: dfo._id,
    sanctioningAuthorityRole: 'DFO',
    sanctioningAuthorityName: dfo.name,
    surveyNumber: '318/2A',
    village: 'Thuckalay',
    approvedTrees: [
      { treeNo: 'T-01', species: 'Teak', girthCm: 114 },
      { treeNo: 'T-02', species: 'Teak', girthCm: 99 },
    ],
    totalApprovedCount: 2,
    validFrom,
    validTo,
    replantingCount: 10,
    securityDepositInr: 3000,
    conditions: 'Plant 10 native saplings; record felling before transit pass.',
    qrVerifyUrl: '/verify/ORD-2026-1001',
  });
  const orderDocA = await createOfficialPdfDocument({
    applicationId: appA._id,
    docType: 'TREE_FELLING_ORDER_PDF',
    stage: 'APPROVED',
    issuedByRole: 'DFO',
    issuedByUserId: dfo._id,
    issuedByName: dfo.name,
    filenamePrefix: 'order-ORD-2026-1001',
    title: 'OFFICIAL TREE FELLING PERMISSION ORDER',
    subtitle: 'Order No: ORD-2026-1001 | File: KKH42-2026-1001',
    lines: buildPermitOrderLines({ app: appA, order: orderA }),
    qrVerifyPath: '/verify/ORD-2026-1001',
  });
  orderA.pdfDocId = orderDocA._id;
  await orderA.save();

  await ReplantingCheck.create({
    applicationId: appA._id,
    ownerId: applicant._id,
    requiredSaplings: 10,
    securityDepositInr: 3000,
    checks: [
      { monthInterval: 3, dueDate: new Date(validTo.getTime() + 90 * 86400 * 1000), status: 'PENDING' },
      { monthInterval: 6, dueDate: new Date(validTo.getTime() + 180 * 86400 * 1000), status: 'PENDING' },
      { monthInterval: 12, dueDate: new Date(validTo.getTime() + 365 * 86400 * 1000), status: 'PENDING' },
    ],
  });

  // 4B. SAMPLE FILE 2 (ROUTE_B): Pechiparai Hill Area (Jointly Owned) sitting at COMMITTEE_PENDING
  const treesB = [{ treeNo: 'H-01', species: 'Rosewood', count: 2, approxGirthCm: 135, lat: 8.445, lng: 77.311 }];
  const hashB = computeTreeListHash({ surveyNumber: '204/1B', village: 'Pechiparai', trees: treesB });
  const appB = await Application.create({
    acknowledgmentNumber: 'KKH42-2026-2002',
    routeType: 'ROUTE_B',
    effectiveRoute: 'ROUTE_B',
    applicantId: applicant._id,
    applicantType: 'BUYER_CONTRACTOR',
    applicantName: applicant.name,
    applicantMaskedId: applicant.maskedId,
    surveyParcelId: parcels[1]._id,
    surveyNumber: '204/1B',
    village: 'Pechiparai',
    taluk: 'Kalkulam',
    range: 'Kulasekaram Range',
    landCategory: 'HILL_PRIVATE_FOREST',
    location: { type: 'Point', coordinates: [77.311, 8.445] },
    purpose: 'land_clearing',
    trees: treesB,
    totalTrees: 2,
    treeListHash: hashB,
    state: 'COMMITTEE_PENDING',
    revenueState: 'REVENUE_VERIFIED',
    revenueVerified: true,
    revenueRemarks: '[Tahsildar] Hill Area Revenue Report verified.',
    assignedFroId: fro._id,
    assignedFroName: fro.name,
    submittedAt: new Date(now.getTime() - 6 * 86400 * 1000),
    timeline: [
      { stage: 'SUBMITTED', fromState: 'AWAITING_CONSENT', toState: 'SUBMITTED', actorId: applicant._id, actorRole: 'APPLICANT', actorName: applicant.name, action: 'APPLICATION_SUBMITTED', reason: 'Hill area parcel 204/1B submitted with primary consent + co-owner NOC.' },
      { stage: 'REVENUE_VERIFIED', fromState: 'TAHSILDAR_PENDING', toState: 'REVENUE_VERIFIED', actorId: tahsildar._id, actorRole: 'TAHSILDAR', actorName: tahsildar.name, action: 'TAHSILDAR_APPROVE', reason: 'Revenue Committee Report verified.' },
      { stage: 'COMMITTEE_PENDING', fromState: 'INSPECTED', toState: 'COMMITTEE_PENDING', actorId: secretary._id, actorRole: 'COMMITTEE_SECRETARY', actorName: secretary.name, action: 'PLACED_ON_COMMITTEE_AGENDA', reason: 'Placed on District Hill Area Committee agenda.' },
    ],
  });
  await Consent.create({
    applicationId: appB._id,
    ownerId: owner1._id,
    ownerName: owner1.name,
    surveyNumber: '204/1B',
    exactTrees: treesB,
    treeListHash: hashB,
    validityPeriodDays: 90,
    damageResponsibilityAccepted: true,
    decision: 'ACCEPTED',
    decidedAt: now,
  });
  await NOC.create({
    applicationId: appB._id,
    coOwnerId: owner2._id,
    coOwnerName: owner2.name,
    surveyNumber: '204/1B',
    treeListHash: hashB,
    status: 'SIGNED',
    signedAt: now,
  });
  await Inspection.create({
    applicationId: appB._id,
    assignedFroId: fro._id,
    assignedFroName: fro.name,
    scheduledDate: new Date(now.getTime() - 3 * 86400 * 1000),
    enumerationItems: [
      { treeNo: 'H-01', species: 'Rosewood', girthCm: 138, heightM: 14.2, lat: 8.445, lng: 77.311, recordedBy: fro._id, recordedByRole: 'FRO' },
      { treeNo: 'H-02', species: 'Rosewood', girthCm: 129, heightM: 13.4, lat: 8.4451, lng: 77.3112, recordedBy: fro._id, recordedByRole: 'FRO' },
    ],
    mahazar: { froSigned: true, froSignedAt: now, froName: fro.name, vaoSigned: true, vaoSignedAt: now, vaoName: vao.name, landownerSigned: true, landownerSignedAt: now, landownerName: owner1.name },
    reportFormName: 'Form III (Hill Area Inspection Report)',
    recommendation: 'RECOMMEND_WITH_CONDITIONS',
    remarks: 'Two Rosewood trees verified under steep-slope stabilization rules.',
    submittedAt: new Date(now.getTime() - 2 * 86400 * 1000),
  });
  await createOfficialPdfDocument({
    applicationId: appB._id,
    docType: 'FIELD_INSPECTION_REPORT',
    stage: 'INSPECTED',
    issuedByRole: 'FRO',
    issuedByUserId: fro._id,
    issuedByName: fro.name,
    filenamePrefix: 'form3-KKH42-2026-2002',
    title: 'FORM III (HILL AREA INSPECTION REPORT)',
    subtitle: 'File: KKH42-2026-2002 | Pechiparai Hill Area',
    lines: [
      { label: 'Survey & Village', value: '204/1B, Pechiparai' },
      { label: 'Recommendation', value: 'RECOMMEND_WITH_CONDITIONS' },
      { label: 'FRO Notes', value: 'Contour bunding check advised by soil conservation engineer.' },
    ],
  });
  await CommitteeMeeting.create({
    applicationId: appB._id,
    agendaDate: new Date(now.getTime() + 3 * 86400 * 1000),
    agendaNote: 'District Hill Area Committee Sitting — Pechiparai Ecological Zone Review.',
    scheduledBy: secretary._id,
  });
  await startSlaTimer({ app: appB });

  // 4C. SAMPLE FILE 3 (ROUTE_C): Tirparappu Sandalwood sitting at POST_FELLING_VERIFIED (Transit BLOCKED -> Handover needed)
  const treesC = [{ treeNo: 'S-01', species: 'Sandalwood', count: 1, approxGirthCm: 64, lat: 8.391, lng: 77.262 }];
  const hashC = computeTreeListHash({ surveyNumber: '512/3C', village: 'Tirparappu', trees: treesC });
  const appC = await Application.create({
    acknowledgmentNumber: 'KKH42-2026-3003',
    orderNumber: 'ORD-2026-3003',
    routeType: 'ROUTE_C',
    effectiveRoute: 'ROUTE_C',
    applicantId: owner1._id,
    applicantType: 'LANDOWNER',
    applicantName: owner1.name,
    applicantMaskedId: owner1.maskedId,
    surveyParcelId: parcels[2]._id,
    surveyNumber: '512/3C',
    village: 'Tirparappu',
    taluk: 'Kalkulam',
    range: 'Kulasekaram Range',
    landCategory: 'PATTA',
    location: { type: 'Point', coordinates: [77.262, 8.391] },
    purpose: 'domestic',
    trees: treesC,
    totalTrees: 1,
    treeListHash: hashC,
    state: 'POST_FELLING_VERIFIED',
    revenueState: 'REVENUE_VERIFIED',
    revenueVerified: true,
    assignedFroId: fro._id,
    assignedFroName: fro.name,
    validFrom,
    validTo,
    submittedAt: new Date(now.getTime() - 10 * 86400 * 1000),
    timeline: [
      { stage: 'APPROVED', fromState: 'SANCTION_PENDING', toState: 'APPROVED', actorId: dfo._id, actorRole: 'DFO', actorName: dfo.name, action: 'PERMIT_ORDER_ISSUED', reason: 'Sandalwood Order ORD-2026-3003 issued; private transit barred.' },
      { stage: 'POST_FELLING_VERIFIED', fromState: 'FELLING_IN_PROGRESS', toState: 'POST_FELLING_VERIFIED', actorId: fro._id, actorRole: 'FRO', actorName: fro.name, action: 'POST_FELLING_VERIFIED', reason: 'Heartwood billets sealed for Depot Handover.' },
    ],
  });
  await Order.create({
    orderNumber: 'ORD-2026-3003',
    applicationId: appC._id,
    sanctioningAuthorityId: dfo._id,
    sanctioningAuthorityRole: 'DFO',
    sanctioningAuthorityName: dfo.name,
    surveyNumber: '512/3C',
    village: 'Tirparappu',
    approvedTrees: [{ treeNo: 'S-01', species: 'Sandalwood', girthCm: 64 }],
    totalApprovedCount: 1,
    validFrom,
    validTo,
    replantingCount: 5,
    securityDepositInr: 1500,
    conditions: 'ROUTE_C Mandatory: Handover felled Sandalwood to Forest Department Depot. Transit Permit disabled.',
    qrVerifyUrl: '/verify/ORD-2026-3003',
  });
  await FellingLog.create({
    applicationId: appC._id,
    loggedBy: owner1._id,
    treesFelled: [{ treeNo: 'S-01', species: 'Sandalwood' }],
    workerCount: 2,
    wages: [
      { workerAlias: 'Worker-A', wageInr: 1200 },
      { workerAlias: 'Worker-B', wageInr: 1200 },
    ],
    unauthorizedTreesFlagged: false,
    postFellingReport: {
      froId: fro._id,
      froName: fro.name,
      logCount: 3,
      estimatedVolumeCuFt: 11.4,
      remarks: 'All Sandalwood billets stamped and sealed for Forest Depot handover.',
      verifiedAt: now,
    },
  });
  await ReplantingCheck.create({
    applicationId: appC._id,
    ownerId: owner1._id,
    requiredSaplings: 5,
    securityDepositInr: 1500,
    checks: [3, 6, 12].map((m) => ({ monthInterval: m, dueDate: new Date(validTo.getTime() + m * 30 * 86400 * 1000), status: 'PENDING' })),
  });

  // 4D. SAMPLE FILE 4 (ROUTE_D): TANGEDCO Utility Line Clearance at Boothapandi -> FOREST_SCRUTINY & VAO_PENDING
  const treesD = [{ treeNo: 'U-01', species: 'Teak', count: 3, approxGirthCm: 88, lat: 8.267, lng: 77.441 }];
  const hashD = computeTreeListHash({ surveyNumber: '78/4D', village: 'Boothapandi', trees: treesD });
  const appD = await Application.create({
    acknowledgmentNumber: 'KKH42-2026-4004',
    routeType: 'ROUTE_D',
    effectiveRoute: 'ROUTE_B',
    applicantId: applicant._id,
    applicantType: 'GOVT_UTILITY',
    applicantName: applicant.name,
    applicantMaskedId: applicant.maskedId,
    firmDetails: { firmName: 'TANGEDCO 33kV Feeder Division', propertyMark: 'GOVT-TNEB-KK' },
    surveyParcelId: parcels[3]._id,
    surveyNumber: '78/4D',
    village: 'Boothapandi',
    taluk: 'Thovalai',
    range: 'Boothapandi Range',
    landCategory: 'PATTA',
    location: { type: 'Point', coordinates: [77.441, 8.267] },
    purpose: 'public_work',
    trees: treesD,
    totalTrees: 3,
    treeListHash: hashD,
    state: 'FOREST_SCRUTINY',
    revenueState: 'VAO_PENDING',
    revenueVerified: false,
    routeDNotice: {
      noticeIssued: true,
      noticeIssuedAt: new Date(now.getTime() - 86400 * 1000),
      compensationValuationInr: 13500,
      landownerResponse: 'PENDING',
    },
    submittedAt: new Date(now.getTime() - 86400 * 1000),
    timeline: [
      { stage: 'SUBMITTED', fromState: 'AWAITING_CONSENT', toState: 'FOREST_SCRUTINY', actorId: applicant._id, actorRole: 'APPLICANT', actorName: applicant.name, action: 'OPENED_REVENUE_AND_FOREST', reason: 'Utility Route D file opened parallel Revenue (VAO_PENDING) and Forest Scrutiny.' },
    ],
  });
  await Consent.create({
    applicationId: appD._id,
    ownerId: owner1._id,
    ownerName: owner1.name,
    surveyNumber: '78/4D',
    exactTrees: treesD,
    treeListHash: hashD,
    validityPeriodDays: 90,
    damageResponsibilityAccepted: true,
    decision: 'ACCEPTED',
    decidedAt: now,
  });
  await NOC.create({
    applicationId: appD._id,
    coOwnerId: owner2._id,
    coOwnerName: owner2.name,
    surveyNumber: '78/4D',
    treeListHash: hashD,
    status: 'SIGNED',
    signedAt: now,
  });
  await startSlaTimer({ app: appD });

  // 5. Seed Field Sensors & Sample Chainsaw Alert (Matches simulator & tests)
  const devices = await Device.insertMany([
    {
      deviceId: 'D001',
      name: 'Padmanabhapuram Fort Perimeter Node',
      areaName: 'Padmanabhapuram Green Belt',
      taluk: 'Kalkulam',
      landType: 'Government',
      consentGiven: true,
      secretKeyHash: hashSecretKey(env.demoDeviceKeys.D001),
      secretKeyEnc: encryptSecretKey(env.demoDeviceKeys.D001),
      location: { type: 'Point', coordinates: [77.3267, 8.2508] },
      status: 'ONLINE',
      battery: 91,
      signal: -62,
      lastSeen: now,
      assignedOfficers: { vaoId: vao._id, forestOfficerId: fro._id, subCollectorId: subCollector._id },
    },
    {
      deviceId: 'D002',
      name: 'Thuckalay Approved Harvest Node',
      areaName: 'Thuckalay Survey 318/2A Plot',
      taluk: 'Kalkulam',
      landType: 'Private',
      consentGiven: true,
      secretKeyHash: hashSecretKey(env.demoDeviceKeys.D002),
      secretKeyEnc: encryptSecretKey(env.demoDeviceKeys.D002),
      location: { type: 'Point', coordinates: [77.315, 8.241] },
      status: 'ONLINE',
      battery: 84,
      signal: -68,
      lastSeen: now,
      landownerId: owner1._id,
      assignedOfficers: { vaoId: vao._id, forestOfficerId: fro._id, subCollectorId: subCollector._id },
    },
    {
      deviceId: 'D003',
      name: 'Aralvaimozhi Sanctuary Ridge Node',
      areaName: 'Aralvaimozhi Western Ridge',
      taluk: 'Thovalai',
      landType: 'Government',
      consentGiven: true,
      secretKeyHash: hashSecretKey(env.demoDeviceKeys.D003),
      secretKeyEnc: encryptSecretKey(env.demoDeviceKeys.D003),
      location: { type: 'Point', coordinates: [77.5419, 8.2554] },
      status: 'ONLINE',
      battery: 76,
      signal: -74,
      lastSeen: now,
      assignedOfficers: { vaoId: vao._id, forestOfficerId: fro._id, subCollectorId: subCollector._id },
    },
  ]);

  const sampleEvtId = 'EVT-SEED-1001';
  const savedSnap = await storageService.saveBuffer({
    folder: 'evidence',
    originalName: `${sampleEvtId}-snapshot.png`,
    buffer: Buffer.from(SAMPLE_PNG_BASE64, 'base64'),
  });

  const sampleEvent = await SensorEvent.create({
    eventId: sampleEvtId,
    deviceId: 'D001',
    deviceRef: devices[0]._id,
    eventTime: new Date(now.getTime() - 4 * 60_000),
    sensors: { soundDb: 96, soundPattern: 'chainsaw', vibrationLevel: 0.82, motionDetected: true },
    confidence: 0.94,
    location: { type: 'Point', coordinates: [77.3267, 8.2508] },
    cameraTriggered: true,
    severity: 'HIGH',
    triggeredSignals: ['sound:chainsaw(96dB)', 'vibration:0.82', 'motion:PIR', 'camera:triggered'],
    classification: 'SUSPECTED_ILLEGAL',
    evidence: {
      snapshotKey: savedSnap.storageKey,
      snapshotMime: 'image/png',
      receivedAt: new Date(now.getTime() - 3 * 60_000),
    },
  });

  await Alert.create({
    alertId: 'ALT-SEED-9001',
    type: 'ILLEGAL_ACTIVITY',
    eventId: sampleEvtId,
    eventRef: sampleEvent._id,
    deviceId: 'D001',
    areaName: 'Padmanabhapuram Green Belt',
    location: { type: 'Point', coordinates: [77.3267, 8.2508] },
    severity: 'HIGH',
    status: 'NEW',
    sensorSnapshot: {
      soundDb: 96,
      soundPattern: 'chainsaw',
      vibrationLevel: 0.82,
      motionDetected: true,
      confidence: 0.94,
      cameraTriggered: true,
      triggeredSignals: ['sound:chainsaw(96dB)', 'vibration:0.82', 'motion:PIR', 'camera:triggered'],
    },
    evidenceSnapshotUrl: `/api/media/evidence/${sampleEvtId}/snapshot`,
    summary: 'HIGH suspected illegal tree-cutting signal at Padmanabhapuram Green Belt (chainsaw + vibration + motion + camera).',
    escalationDeadline: new Date(now.getTime() + 6 * 60_000),
    assignedOfficers: devices[0].assignedOfficers,
    timeline: [
      {
        status: 'NEW',
        actorName: 'Edge Node D001',
        actorRole: 'Sensor Network',
        notes: 'Initial sample alert ingested with multi-signal chainsaw detection.',
        timestamp: new Date(now.getTime() - 4 * 60_000),
      },
    ],
  });

  // 6. Initialize SHA-256 hash-chained AuditLog genesis entry
  await recordAudit({
    actorRole: 'System',
    actorName: 'ARBOR-KK Seed Engine',
    action: 'SYSTEM_SEEDED',
    entityType: 'System',
    entityId: 'KKH42-ARBOR-KK',
    fromState: '',
    toState: 'READY',
    details: 'Seeded 14 dummy users (13 roles + co-owner), 8 villages across 3 taluks, 5 parcels, 4 route applications (ROUTE_A..D), D001-D003, and sample alert.',
  });

  return { seeded: true, users: users.length, villages: 8, applications: 4, devices: devices.length };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  connectDatabase()
    .then(async ({ mode }) => {
      const result = await seedDatabase({ reset: true });
      console.log(`[ARBOR-KK Seed] Mode=${mode}`, result);
      await disconnectDatabase();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('[ARBOR-KK Seed Failed]', err);
      await disconnectDatabase();
      process.exit(1);
    });
}
