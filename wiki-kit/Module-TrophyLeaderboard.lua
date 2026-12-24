-- Optional convenience module. Install at [[Module:TrophyLeaderboard]] on the
-- wiki (Scribunto is enabled by default on Miraheze) together with the
-- companion [[Template:TrophyLeaderboard]] (see Template-TrophyLeaderboard.wikitext).
--
-- Lets editors write:
--   {{TrophyLeaderboard
--   | id = padel-2026
--   | name1 = Ana Gómez   | points1 = 1420 | change1 = 1
--   | name2 = Luis Pérez  | points2 = 1310 | change2 = -1
--   }}
-- instead of hand-writing the JSON data block.

local p = {}

function p.main( frame )
	local args = frame:getParent() and frame:getParent().args or frame.args
	local id = args.id or "trophy-leaderboard"
	local component = args.component or "leaderboard-rankings"

	local rows = {}
	local i = 1
	while args[ "name" .. i ] do
		local row = {
			rank = tonumber( args[ "rank" .. i ] ) or i,
			name = args[ "name" .. i ],
			points = tonumber( args[ "points" .. i ] ) or 0,
		}
		if args[ "change" .. i ] then
			row.change = tonumber( args[ "change" .. i ] )
		end
		table.insert( rows, row )
		i = i + 1
	end

	local json = mw.text.jsonEncode( rows )

	-- Two sibling tags (not nested): mount.tsx's createRoot() takes over
	-- the .trophy-widget div's contents, so the data block must live
	-- outside it, found by id via document.getElementById().
	local widget = mw.html.create( "div" )
		:addClass( "trophy-widget" )
		:attr( "data-component", component )
		:attr( "data-source", id )

	local dataBlock = mw.html.create( "pre" )
		:addClass( "trophy-data" )
		:attr( "id", id )
		:css( "display", "none" )
		:wikitext( json )

	return tostring( widget ) .. tostring( dataBlock )
end

return p
