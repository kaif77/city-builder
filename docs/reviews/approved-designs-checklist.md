# Checklist for testing the approved designs by hand

Open the game (`npm run build`, then `npx vite preview --port 5395`, then http://localhost:5395). Use a **new** city, not one you care about. Tick what works; write
down what you did, what you expected and what happened for the rest. Items marked **(not seen by hand)** were only checked by automatic tests.

## First: zones and the Builders list (2026-12-29)

Save your city and reload the page before you begin. A copy of a city with medium homes is best.
- [ ] **Repaint.** Paint High over a street of medium homes. After the next midnight the first homes become building sites, a few more each night. People stay in the others until their turn.
- [ ] **No waiting for utilities.** Do it in a city whose power or water is nearly full. The homes are built all the same. Without power or water the new ones stand empty; add a plant and they fill.
- [ ] **Empty plots go on.** Paint empty land High at the same time. Building starts there too, in the first day.
- [ ] **The list.** Open Builders (the helmet). "Working now" shows zone sites and "Rebuild homes as High". "Waiting" shows empty plots and the homes still to come. Click Show a few times: it goes from place to place.
- [ ] **Rings on the map.** Zoom in on a zone where building goes on: a hard hat in a ring over each site. Let time run: the ring fills, and it goes when the building is finished.
- [ ] **Hourglasses.** Homes that wait to be rebuilt have a small hourglass. Zoom out: signs join and show a number in blue. Click a joined sign: the view flies closer.
- [ ] **Bars.** In Builders each row at work has a bar. After a midnight, "Rebuild homes as High" says how many have begun, for example "Begun: 12 of 120".
- [ ] **Stopped, with a reason.** Paint shops where shop demand is 0 %, or zone land far from a road. Each appears under "Stopped" with its reason, and "See what to do" opens what helps.
- [ ] **The message.** Pause growth in a district (Districts) with homes that wait to be rebuilt. The list and the notifications say that you paused it.
- [ ] **Without teams.** Press "Build without teams". The list still works. Switch the teams on again.
- [ ] Buildings you place yourself still wait for a team; Move up and Cancel still work.

## At the start (new Classic city)
- [ ] The top bar shows a real date (1 March 1950). A click on it opens a calendar with a 5-day forecast.
- [ ] Hold a school or clinic over the map: the label counts the people it would serve and their homes light up.
- [ ] Place a few buildings: teams come, a ring shows the progress, others wait in line. The helmet in the left bar opens the Builders panel.
- [ ] Zoom in on a site and click a worker. He answers.
- [ ] An orange cat sleeps somewhere. Find it, give it a name, see City, Album.
- [ ] Esc closes the Approval card. A second Esc opens the pause menu, and letter keys do nothing behind it.

## From 500 to 2,000 residents
- [ ] People ask you to decide something. Each answer shows its good and bad side before you choose.
- [ ] Approval, City needs: what people miss, with a button for each.
- [ ] Homes in smoke: one sign for each neighbourhood. A click opens a home that says where the smoke comes from.
- [ ] A cemetery fills, warns at 5 free spaces, and offers four choices when full.
- [ ] Give a building to two teams, or choose fast or careful work on its card.
- [ ] A fire engine, a rubbish truck and school children drive and walk by.

## From 2,000 residents
- [ ] A statue of the mayor stands near the middle. Its card can move it.
- [ ] Under 45 % approval fewer people move in, and the game says so.
- [ ] Paint a district: it asks for something of its own.
- [ ] From 4,000 residents: a plant that has worked for about 40 days is Worn, and can be repaired or replaced.
- [ ] A small monument is a big project with four stages, and a plaque at the end. It needs 8 teams.

## Only over a longer time (not seen by hand)
- [ ] Winter: snow is forecast, the power warning comes up to 3 days before, a power store helps.
- [ ] A petting farm: Biscuit the goat escapes after 10 to 15 days. Three clicks catch him.
- [ ] After a fire, the ruin's Rebuild puts the same building back.
- [ ] A full landfill can become a town square.
- [ ] Gary, the pothole, the traffic cone, the pigeon king; at last all of them together.

## Everywhere
- [ ] Settings, Game: switch off the cat and goat, and the surprises. They go away.
- [ ] Settings: Reduced motion. Everybody stands still.
- [ ] Load one of your older cities (a copy): it opens, and work already begun goes on.
- [ ] The same on a phone. Real phones, Safari, Firefox and Edge were not tested.
