// Code-built American Hometown models, keyed by catalogue id.
import type * as THREE from 'three';
import { buildBallField, VARIANTS as ballFieldVariants } from './ballField';
import { buildBrickMidrise, VARIANTS as midriseVariants } from './brickMidrise';
import { buildCannery, VARIANTS as canneryVariants } from './cannery';
import { buildClapboardHome, VARIANTS as homeVariants } from './clapboardHome';
import { buildCornerDiner, VARIANTS as dinerVariants } from './cornerDiner';
import { buildCountyLandfill, VARIANTS as landfillVariants } from './countyLandfill';
import { buildCourthouse, VARIANTS as courthouseVariants } from './courthouse';
import { buildDowntownTower, VARIANTS as towerVariants } from './downtownTower';
import { buildDryGoods, VARIANTS as dryGoodsVariants } from './dryGoods';
import { buildElementarySchool, VARIANTS as schoolVariants } from './elementarySchool';
import { buildEngineHouse, VARIANTS as engineVariants } from './engineHouse';
import { buildFamilyClinic, VARIANTS as clinicVariants } from './familyClinic';
import { buildFarmSilos, VARIANTS as silosVariants } from './farmSilos';
import { buildFillingStation, VARIANTS as stationVariants } from './fillingStation';
import { buildFoundersMonument, VARIANTS as monumentVariants } from './foundersMonument';
import { buildFreightWarehouse, VARIANTS as warehouseVariants } from './freightWarehouse';
import { buildHometownStadium, VARIANTS as stadiumVariants } from './hometownStadium';
import { buildFreshMarket, VARIANTS as marketVariants } from './freshMarket';
import { buildGasPowerPlant, VARIANTS as powerVariants } from './gasPowerPlant';
import { buildMachineShop, VARIANTS as machineVariants } from './machineShop';
import { buildMainStreetOffice, VARIANTS as officeVariants } from './mainStreetOffice';
import { buildMarqueeTheater, VARIANTS as theaterVariants } from './marqueeTheater';
import { buildOfficePark, VARIANTS as parkVariants } from './officePark';
import { buildPicnicGrove, VARIANTS as groveVariants } from './picnicGrove';
import { buildPlaygroundPark, VARIANTS as playgroundVariants } from './playgroundPark';
import { buildPocketPark, VARIANTS as pocketVariants } from './pocketPark';
import { buildRailDepot, VARIANTS as depotVariants } from './railDepot';
import { buildRanchBungalow, VARIANTS as ranchVariants } from './ranchBungalow';
import { buildRoadsidePlaza, VARIANTS as plazaVariants } from './roadsidePlaza';
import { buildCountyHospital, VARIANTS as hospitalVariants } from './countyHospital';
import { buildPrecinctHeadquarters, VARIANTS as precinctVariants } from './precinctHeadquarters';
import { buildQuadHall, VARIANTS as quadVariants } from './quadHall';
import { buildReedLibrary, VARIANTS as libraryVariants } from './reedLibrary';
import { buildFireCommand, VARIANTS as fireCommandVariants } from './fireCommand';
import { buildPaintedPonyCarousel, VARIANTS as carouselVariants } from './paintedPonyCarousel';
import { buildQuietGroveCrematorium, VARIANTS as crematoriumVariants } from './quietGroveCrematorium';
import { buildRestHillCemetery, VARIANTS as cemeteryVariants } from './restHillCemetery';
import { buildHarvestMarket, VARIANTS as marketSquareVariants } from './harvestMarket';
import { buildIronRidgeCoalPlant, VARIANTS as coalVariants } from './ironRidgeCoalPlant';
import { buildSunfieldSolarFarm, VARIANTS as solarVariants } from './sunfieldSolarFarm';
import { buildWillowBendFarm, VARIANTS as petFarmVariants } from './willowBendFarm';
import { buildGridlineSubstation, VARIANTS as substationVariants } from './gridlineSubstation';
import { buildRiverbankIntake, VARIANTS as intakeVariants } from './riverbankIntake';
import { buildSpringheadWell, VARIANTS as wellVariants } from './springheadWell';
import { buildStillwaterDam, VARIANTS as damVariants } from './stillwaterDam';
import { buildClearwellWaterworks, VARIANTS as waterworksVariants } from './clearwellWaterworks';
import { buildHeadwallOutfall, VARIANTS as outfallVariants } from './headwallOutfall';
import { buildLagoonPonds, VARIANTS as lagoonVariants } from './lagoonPonds';
import { buildNeighbourhoodTreatment, VARIANTS as treatmentVariants } from './neighbourhoodTreatment';
import { buildCinderHillIncinerator, VARIANTS as incineratorVariants } from './cinderHillIncinerator';
import { buildIronstoneMine, VARIANTS as mineVariants } from './ironRidgeMine';
import { buildPrairieOilWell, VARIANTS as oilWellVariants } from './prairieOilWell';
import { buildBuildersYard, VARIANTS as yardVariants } from './buildersYard';
import { buildSecondLifeRecycling, VARIANTS as recyclingVariants } from './secondLifeRecycling';
import { buildAnvilSteelWorks, VARIANTS as anvilVariants } from './anvilSteelWorks';
import { buildCedarCreekSawmill, VARIANTS as sawmillVariants } from './cedarCreekSawmill';
import { buildHarborPointRefinery, VARIANTS as refineryVariants } from './harborPointRefinery';
import { buildPlowlandFarm, VARIANTS as plowlandVariants } from './plowlandFarm';
import { buildTimberlinePlot, VARIANTS as timberlineVariants } from './timberlinePlot';
import { buildSavingsBank, VARIANTS as bankVariants } from './savingsBank';
import { buildSewagePlant, VARIANTS as sewageVariants } from './sewagePlant';
import { buildSheriffOffice, VARIANTS as sheriffVariants } from './sheriffOffice';
import { buildSkylineTower, VARIANTS as skylineVariants } from './skylineTower';
import { buildStackedFlats, VARIANTS as flatsVariants } from './stackedFlats';
import { buildSteelMill, VARIANTS as millVariants } from './steelMill';
import { buildTownGreen, VARIANTS as greenVariants } from './townGreen';
import { buildTownHall, VARIANTS as hallVariants } from './townHall';
import { buildTwinHouse, VARIANTS as twinVariants } from './twinHouse';
import { buildWaterTank, VARIANTS as tankVariants } from './waterTank';
import { buildWindTurbine, VARIANTS as turbineVariants } from './windTurbine';
import {
  APARTMENT_VARIANTS, buildCornerWalkup, buildGableCottage, buildGardenApartments, buildLaneHouse, buildRowHouse,
  COTTAGE_VARIANTS, LANE_VARIANTS, ROW_VARIANTS, WALKUP_VARIANTS,
} from './infillHomes';
import {
  buildDepartmentStore, buildGlassOffice, buildPartsWorks, buildSlimOffice, buildStreetShop, buildYardWorkshop,
  DEPARTMENT_VARIANTS, GLASS_OFFICE_VARIANTS, PARTS_WORKS_VARIANTS, SLIM_OFFICE_VARIANTS, STREET_SHOP_VARIANTS, YARD_WORKSHOP_VARIANTS,
  buildBoilerHouse, BOILER_HOUSE_VARIANTS,
} from './infillWork';

export interface ModelDef {
  build: (variant?: number) => THREE.Group;
  variants: number;
}

export const americanModels: Record<string, ModelDef> = {
  'us-gable-cottage': { build: buildGableCottage, variants: COTTAGE_VARIANTS.length },
  'us-lane-house': { build: buildLaneHouse, variants: LANE_VARIANTS.length },
  'us-brick-rowhouse': { build: buildRowHouse, variants: ROW_VARIANTS.length },
  'us-corner-walkup': { build: buildCornerWalkup, variants: WALKUP_VARIANTS.length },
  'us-garden-apartments': { build: buildGardenApartments, variants: APARTMENT_VARIANTS.length },
  'us-street-shop': { build: buildStreetShop, variants: STREET_SHOP_VARIANTS.length },
  'us-department-store': { build: buildDepartmentStore, variants: DEPARTMENT_VARIANTS.length },
  'us-slim-office': { build: buildSlimOffice, variants: SLIM_OFFICE_VARIANTS.length },
  'us-glass-office': { build: buildGlassOffice, variants: GLASS_OFFICE_VARIANTS.length },
  'us-boiler-house': { build: buildBoilerHouse, variants: BOILER_HOUSE_VARIANTS.length },
  'us-yard-workshop': { build: buildYardWorkshop, variants: YARD_WORKSHOP_VARIANTS.length },
  'us-parts-works': { build: buildPartsWorks, variants: PARTS_WORKS_VARIANTS.length },
  'us-clapboard-home': { build: buildClapboardHome, variants: homeVariants.length },
  'us-corner-diner': { build: buildCornerDiner, variants: dinerVariants.length },
  'us-water-tank': { build: buildWaterTank, variants: tankVariants.length },
  'us-ranch-bungalow': { build: buildRanchBungalow, variants: ranchVariants.length },
  'us-twin-house': { build: buildTwinHouse, variants: twinVariants.length },
  'us-stacked-flats': { build: buildStackedFlats, variants: flatsVariants.length },
  'us-downtown-tower': { build: buildDowntownTower, variants: towerVariants.length },
  'us-dry-goods': { build: buildDryGoods, variants: dryGoodsVariants.length },
  'us-filling-station': { build: buildFillingStation, variants: stationVariants.length },
  'us-fresh-market': { build: buildFreshMarket, variants: marketVariants.length },
  'us-roadside-plaza': { build: buildRoadsidePlaza, variants: plazaVariants.length },
  'us-main-street-office': { build: buildMainStreetOffice, variants: officeVariants.length },
  'us-savings-bank': { build: buildSavingsBank, variants: bankVariants.length },
  'us-brick-midrise': { build: buildBrickMidrise, variants: midriseVariants.length },
  'us-office-park': { build: buildOfficePark, variants: parkVariants.length },
  'us-skyline-tower': { build: buildSkylineTower, variants: skylineVariants.length },
  'us-machine-shop': { build: buildMachineShop, variants: machineVariants.length },
  'us-farm-silos': { build: buildFarmSilos, variants: silosVariants.length },
  'us-freight-warehouse': { build: buildFreightWarehouse, variants: warehouseVariants.length },
  'us-cannery': { build: buildCannery, variants: canneryVariants.length },
  'us-steel-mill': { build: buildSteelMill, variants: millVariants.length },
  'us-town-hall': { build: buildTownHall, variants: hallVariants.length },
  'us-engine-house': { build: buildEngineHouse, variants: engineVariants.length },
  'us-sheriff-office': { build: buildSheriffOffice, variants: sheriffVariants.length },
  'us-family-clinic': { build: buildFamilyClinic, variants: clinicVariants.length },
  'us-elementary-school': { build: buildElementarySchool, variants: schoolVariants.length },
  'us-gas-power-plant': { build: buildGasPowerPlant, variants: powerVariants.length },
  'us-wind-turbine': { build: buildWindTurbine, variants: turbineVariants.length },
  'us-sewage-plant': { build: buildSewagePlant, variants: sewageVariants.length },
  'us-county-landfill': { build: buildCountyLandfill, variants: landfillVariants.length },
  'us-founders-monument': { build: buildFoundersMonument, variants: monumentVariants.length },
  'us-clock-dome-courthouse': { build: buildCourthouse, variants: courthouseVariants.length },
  'us-rail-depot': { build: buildRailDepot, variants: depotVariants.length },
  'us-marquee-theater': { build: buildMarqueeTheater, variants: theaterVariants.length },
  'us-hometown-stadium': { build: buildHometownStadium, variants: stadiumVariants.length },
  'us-pocket-park': { build: buildPocketPark, variants: pocketVariants.length },
  'us-playground': { build: buildPlaygroundPark, variants: playgroundVariants.length },
  'us-town-green': { build: buildTownGreen, variants: greenVariants.length },
  'us-picnic-grove': { build: buildPicnicGrove, variants: groveVariants.length },
  'us-reed-library': { build: buildReedLibrary, variants: libraryVariants.length },
  'us-quad-hall': { build: buildQuadHall, variants: quadVariants.length },
  'us-county-hospital': { build: buildCountyHospital, variants: hospitalVariants.length },
  'us-precinct-headquarters': { build: buildPrecinctHeadquarters, variants: precinctVariants.length },
  'us-fire-command': { build: buildFireCommand, variants: fireCommandVariants.length },
  'us-rest-hill-cemetery': { build: buildRestHillCemetery, variants: cemeteryVariants.length },
  'us-quiet-grove-crematorium': { build: buildQuietGroveCrematorium, variants: crematoriumVariants.length },
  'us-painted-pony-carousel': { build: buildPaintedPonyCarousel, variants: carouselVariants.length },
  'us-willow-bend-farm': { build: buildWillowBendFarm, variants: petFarmVariants.length },
  'us-harvest-market': { build: buildHarvestMarket, variants: marketSquareVariants.length },
  'us-sunfield-solar-farm': { build: buildSunfieldSolarFarm, variants: solarVariants.length },
  'us-iron-ridge-coal-plant': { build: buildIronRidgeCoalPlant, variants: coalVariants.length },
  'us-stillwater-dam': { build: buildStillwaterDam, variants: damVariants.length },
  'us-gridline-substation': { build: buildGridlineSubstation, variants: substationVariants.length },
  'us-springhead-well': { build: buildSpringheadWell, variants: wellVariants.length },
  'us-riverbank-intake': { build: buildRiverbankIntake, variants: intakeVariants.length },
  'us-clearwell-waterworks': { build: buildClearwellWaterworks, variants: waterworksVariants.length },
  'us-headwall-outfall': { build: buildHeadwallOutfall, variants: outfallVariants.length },
  'us-neighbourhood-treatment': { build: buildNeighbourhoodTreatment, variants: treatmentVariants.length },
  'us-lagoon-ponds': { build: buildLagoonPonds, variants: lagoonVariants.length },
  'us-builders-yard': { build: buildBuildersYard, variants: yardVariants.length },
  'us-second-life-recycling': { build: buildSecondLifeRecycling, variants: recyclingVariants.length },
  'us-cinder-hill-incinerator': { build: buildCinderHillIncinerator, variants: incineratorVariants.length },
  'us-ironstone-mine': { build: buildIronstoneMine, variants: mineVariants.length },
  'us-prairie-oil-well': { build: buildPrairieOilWell, variants: oilWellVariants.length },
  'us-timberline-plot': { build: buildTimberlinePlot, variants: timberlineVariants.length },
  'us-plowland-farm': { build: buildPlowlandFarm, variants: plowlandVariants.length },
  'us-cedar-creek-sawmill': { build: buildCedarCreekSawmill, variants: sawmillVariants.length },
  'us-harbor-point-refinery': { build: buildHarborPointRefinery, variants: refineryVariants.length },
  'us-anvil-steel-works': { build: buildAnvilSteelWorks, variants: anvilVariants.length },
  'us-ball-field': { build: buildBallField, variants: ballFieldVariants.length },
};
