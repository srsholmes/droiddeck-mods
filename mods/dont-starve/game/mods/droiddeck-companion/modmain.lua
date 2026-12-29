-- Everything happens inside pcall: whatever goes wrong here, the game loads and runs as usual.
local pcall = GLOBAL.pcall

AddGamePostInit(function()
	local ok, err = pcall(function()
		modimport("companion.lua")
		DroidDeckCompanion.start(TheGlobalInstance)
	end)
	if not ok then
		print("[droiddeck-companion] did not start: " .. tostring(err))
	end
end)
